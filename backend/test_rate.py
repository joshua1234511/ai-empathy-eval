import os

# An in-memory database, set before the app reads its configuration.
os.environ['DATABASE_URL'] = 'sqlite://'

import pytest
from flask_jwt_extended import create_access_token
from sqlalchemy.exc import IntegrityError

from app import app
from models import db, HumanRating, Scenario, User


@pytest.fixture
def client():
    with app.app_context():
        db.drop_all()
        db.create_all()
        for name in ('rater1', 'rater2'):
            db.session.add(User(username=name, password_hash='unused'))
        for text in ('First', 'Second'):
            db.session.add(Scenario(text=text))
        db.session.commit()
    return app.test_client()


def rate(client, user='rater1', **changes):
    body = {'scenario_id': 1, 'model': 'gptj', 'empathy': 4, 'explanation': 3, **changes}
    with app.app_context():
        token = create_access_token(identity=user)
    return client.post('/api/rate', json=body, headers={'Authorization': f'Bearer {token}'})


def stored():
    with app.app_context():
        return [(r.user_id, r.scenario_id, r.model, r.empathy, r.explanation)
                for r in HumanRating.query.order_by(HumanRating.id)]


def test_a_repeated_rating_is_stored_once(client):
    assert rate(client).status_code == 200
    assert rate(client).status_code == 200
    assert stored() == [(1, 1, 'gptj', 4, 3)]


def test_a_changed_rating_replaces_the_earlier_one(client):
    rate(client)
    assert rate(client, empathy=2, explanation=5).status_code == 200
    assert stored() == [(1, 1, 'gptj', 2, 5)]


def test_other_users_models_and_scenarios_keep_their_own_rating(client):
    rate(client)
    rate(client, user='rater2')
    rate(client, model='llama2')
    rate(client, scenario_id=2)
    assert len(stored()) == 4


def test_the_database_refuses_a_duplicate(client):
    with app.app_context():
        for _ in range(2):
            db.session.add(HumanRating(scenario_id=1, model='gptj', empathy=4, explanation=3, user_id=1))
        with pytest.raises(IntegrityError):
            db.session.commit()
        db.session.rollback()


def test_a_rating_saved_by_a_parallel_request_is_updated(client, monkeypatch):
    rate(client)
    real = HumanRating.find
    calls = []

    def find(*args):
        # The first look happens before the other request has saved its rating.
        calls.append(args)
        return None if len(calls) == 1 else real(*args)

    monkeypatch.setattr(HumanRating, 'find', find)
    assert rate(client, empathy=1).status_code == 200
    assert len(calls) == 2
    assert stored() == [(1, 1, 'gptj', 1, 3)]
