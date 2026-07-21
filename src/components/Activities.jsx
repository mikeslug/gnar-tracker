import React, { useState } from 'react';
import {
  Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, Box, Chip, IconButton, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, FormControl, InputLabel, Select, MenuItem, Tooltip,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import { api } from '../api';

const categoryNames = {
  line: 'Line / Terrain Points',
  ecp_daily: 'Extra Credit - Daily (once per day)',
  ecp_unlimited: 'Extra Credit - Unlimited',
  penalty: 'Penalties',
};

const categoryColors = {
  line: 'success',
  ecp_daily: 'warning',
  ecp_unlimited: 'primary',
  penalty: 'error',
};

const categoryOrder = ['line', 'ecp_daily', 'ecp_unlimited', 'penalty'];

export default function Activities({ activities, isAdmin, onRefresh, showToast }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ name: '', category: 'line', points: '', description: '' });

  const grouped = {};
  activities.forEach(a => {
    if (!grouped[a.category]) grouped[a.category] = [];
    grouped[a.category].push(a);
  });

  const handleAdd = async () => {
    if (!form.name || form.points === '') {
      showToast('Name and points are required', 'error');
      return;
    }
    try {
      await api.createActivity({
        name: form.name,
        category: form.category,
        points: parseInt(form.points),
        description: form.description,
      });
      showToast(`Added "${form.name}"`);
      setForm({ name: '', category: 'line', points: '', description: '' });
      setDialogOpen(false);
      onRefresh();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (activity) => {
    if (!window.confirm(`Delete "${activity.name}"?`)) return;
    try {
      await api.deleteActivity(activity.id);
      showToast(`Deleted "${activity.name}"`);
      onRefresh();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5" sx={{ color: 'primary.main' }}>Activity Point Values</Typography>
        {isAdmin && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialogOpen(true)}>
            Add Activity
          </Button>
        )}
      </Box>

      {categoryOrder.map(cat => {
        if (!grouped[cat]) return null;
        return (
          <Box key={cat} sx={{ mb: 3 }}>
            <Box sx={{
              p: 1.5, mb: 1, borderRadius: 1, bgcolor: 'background.paper',
              borderLeft: 4, borderColor: `${categoryColors[cat]}.main`,
            }}>
              <Typography fontWeight={600} color={`${categoryColors[cat]}.main`}>
                {categoryNames[cat]}
              </Typography>
            </Box>

            <TableContainer component={Paper} elevation={0} sx={{ border: 1, borderColor: 'divider' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Activity</TableCell>
                    <TableCell>Description</TableCell>
                    <TableCell align="right">Points</TableCell>
                    {isAdmin && <TableCell align="center" sx={{ width: 60 }}>Delete</TableCell>}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {grouped[cat].map(a => (
                    <TableRow key={a.id} hover>
                      <TableCell><Typography fontWeight={500}>{a.name}</Typography></TableCell>
                      <TableCell><Typography variant="body2" color="text.secondary">{a.description}</Typography></TableCell>
                      <TableCell align="right">
                        <Chip
                          label={`${a.points > 0 ? '+' : ''}${a.points.toLocaleString()}`}
                          size="small"
                          color={a.points > 0 ? 'success' : 'error'}
                          sx={{ fontFamily: 'monospace', fontWeight: 700 }}
                        />
                      </TableCell>
                      {isAdmin && (
                        <TableCell align="center">
                          <Tooltip title="Delete activity">
                            <IconButton size="small" color="error" onClick={() => handleDelete(a)}>
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        );
      })}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add New Activity</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          <TextField label="Activity Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} fullWidth />
          <FormControl fullWidth>
            <InputLabel>Category</InputLabel>
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} label="Category">
              {categoryOrder.map(cat => <MenuItem key={cat} value={cat}>{categoryNames[cat]}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField label="Points" type="number" value={form.points} onChange={(e) => setForm({ ...form, points: e.target.value })} helperText="Use negative values for penalties" fullWidth />
          <TextField label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} fullWidth multiline rows={2} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleAdd}>Add Activity</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
