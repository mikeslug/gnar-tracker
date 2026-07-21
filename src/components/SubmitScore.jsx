import React, { useState } from 'react';
import {
  Typography, FormControl, InputLabel, Select, MenuItem, ListSubheader,
  TextField, Button, Paper,
} from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import { api } from '../api';

const categoryNames = {
  line: 'Line / Terrain Points',
  ecp_daily: 'Extra Credit - Daily',
  ecp_unlimited: 'Extra Credit - Unlimited',
  penalty: 'Penalties',
};

const categoryOrder = ['line', 'ecp_daily', 'ecp_unlimited', 'penalty'];

export default function SubmitScore({ activities, showToast }) {
  const [activityId, setActivityId] = useState('');
  const [notes, setNotes] = useState('');

  const grouped = {};
  activities.forEach(a => {
    if (!grouped[a.category]) grouped[a.category] = [];
    grouped[a.category].push(a);
  });

  const activityMenuItems = [];
  categoryOrder.forEach(cat => {
    if (!grouped[cat]) return;
    activityMenuItems.push(
      <ListSubheader key={cat} sx={{ bgcolor: 'background.paper', color: 'text.secondary', fontWeight: 600 }}>
        {categoryNames[cat]}
      </ListSubheader>
    );
    grouped[cat].forEach(a => {
      const sign = a.points > 0 ? '+' : '';
      activityMenuItems.push(
        <MenuItem key={a.id} value={a.id}>
          {a.name} ({sign}{a.points.toLocaleString()} pts)
        </MenuItem>
      );
    });
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activityId) {
      showToast('Select an activity', 'error');
      return;
    }
    try {
      const claim = await api.createClaim(activityId, notes);
      const sign = claim.points > 0 ? '+' : '';
      showToast(`Claimed ${claim.activity_name} for ${sign}${claim.points.toLocaleString()} pts!`);
      setNotes('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <Typography variant="h5" sx={{ mb: 2, color: 'primary.main' }}>Submit a Score Claim</Typography>
      <Paper component="form" onSubmit={handleSubmit} sx={{ p: 3, border: 1, borderColor: 'divider' }} elevation={0}>
        <FormControl fullWidth sx={{ mb: 2 }}>
          <InputLabel>Activity</InputLabel>
          <Select value={activityId} onChange={(e) => setActivityId(e.target.value)} label="Activity">
            {activityMenuItems}
          </Select>
        </FormControl>

        <TextField
          fullWidth
          label="Notes (optional)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Any details about the claim..."
          sx={{ mb: 2 }}
        />

        <Button type="submit" variant="contained" fullWidth size="large" endIcon={<SendIcon />}>
          Claim Points
        </Button>
      </Paper>
    </>
  );
}
