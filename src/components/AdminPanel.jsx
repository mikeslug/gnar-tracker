import React, { useState, useEffect } from 'react';
import {
  Typography, Box, Paper, Chip, Stack, Tooltip, IconButton,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import { api } from '../api';

export default function AdminPanel({ showToast }) {
  const [players, setPlayers] = useState([]);

  const loadPlayers = async () => {
    setPlayers(await api.getPlayers());
  };

  useEffect(() => { loadPlayers(); }, []);

  const handleDelete = async (player) => {
    if (!window.confirm(`Delete "${player.name}"? This will remove all their score claims.`)) return;
    try {
      await api.deletePlayer(player.id);
      showToast(`Deleted "${player.name}"`);
      loadPlayers();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <Typography variant="h5" sx={{ mb: 2, color: 'primary.main' }}>Admin Panel</Typography>

      <Typography variant="h6" sx={{ mb: 1.5, color: 'text.secondary' }}>
        Manage Players
      </Typography>
      {players.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 3, color: 'text.secondary' }}>
          <Typography>No players registered yet.</Typography>
        </Box>
      ) : (
        <Stack spacing={1}>
          {players.map(p => (
            <Paper key={p.id} sx={{ p: 1.5, border: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }} elevation={0}>
              <Box>
                <Typography fontWeight={500}>{p.name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  Registered {new Date(p.created_at + 'Z').toLocaleDateString()}
                </Typography>
              </Box>
              <Tooltip title="Delete player">
                <IconButton color="error" onClick={() => handleDelete(p)}>
                  <DeleteIcon />
                </IconButton>
              </Tooltip>
            </Paper>
          ))}
        </Stack>
      )}
    </>
  );
}
