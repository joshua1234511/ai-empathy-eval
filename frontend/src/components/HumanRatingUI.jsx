import React, { useState } from 'react';
import axios from 'axios';

export default function HumanRatingUI({ scenarioId, results, onRated }) {
  const [ratings, setRatings] = useState({});
  // Models whose rating the server has stored: never send these again.
  const [saved, setSaved] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleChange = (model, field, value) => {
    setRatings(r => ({ ...r, [model]: { ...r[model], [field]: value } }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const token = localStorage.getItem('token');
    const newlySaved = {};
    const outcomes = await Promise.allSettled(results.map(async r => {
      const { empathy, explanation } = ratings[r.model] || {};
      if (saved[r.model] || !empathy || !explanation) return;
      await axios.post('/api/rate', {
        scenario_id: scenarioId,
        model: r.model,
        empathy: Number(empathy),
        explanation: Number(explanation)
      }, { headers: { Authorization: `Bearer ${token}` } });
      newlySaved[r.model] = true;
    }));
    setSaved(s => ({ ...s, ...newlySaved }));
    if (outcomes.some(o => o.status === 'rejected')) {
      setError('Error submitting ratings');
    } else {
      setDone(true);
      if (onRated) onRated();
    }
    setLoading(false);
  };

  if (done) return <div>Thank you for rating!</div>;

  return (
    <form onSubmit={handleSubmit}>
      <h3>Human Ratings</h3>
      {results.map(r => (
        <div key={r.model} style={{marginBottom:10}}>
          <b>{r.model}</b>
          <div>Empathy (1-5): <input type="number" min="1" max="5" value={ratings[r.model]?.empathy||''} onChange={e => handleChange(r.model, 'empathy', e.target.value)} disabled={saved[r.model]} required /></div>
          <div>Explanation (1-5): <input type="number" min="1" max="5" value={ratings[r.model]?.explanation||''} onChange={e => handleChange(r.model, 'explanation', e.target.value)} disabled={saved[r.model]} required /></div>
        </div>
      ))}
      <button type="submit" disabled={loading}>{loading ? 'Submitting...' : 'Submit Ratings'}</button>
      {error && <div style={{color:'red'}}>{error}</div>}
    </form>
  );
}
