import React, { useState, useEffect } from 'react';
import {
  Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, Box, Chip,
} from '@mui/material';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import { api } from '../api';

const medalColors = ['#ffd54f', '#b0bec5', '#ff8a65'];

export default function Leaderboard() {
  const [rows, setRows] = useState([]);

  const load = async () => {
    setRows(await api.getLeaderboard());
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  if (rows.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
        <Typography>No players yet. Register to get started!</Typography>
      </Box>
    );
  }

  return (
    <>
      <Typography variant="h5" sx={{ mb: 2, color: 'primary.main' }}>Leaderboard</Typography>
      <TableContainer component={Paper} elevation={0} sx={{ border: 1, borderColor: 'divider' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ width: 60 }} align="center">#</TableCell>
              <TableCell>Player</TableCell>
              <TableCell align="right">Points</TableCell>
              <TableCell align="center">Claims</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={r.id} hover>
                <TableCell align="center">
                  {i < 3 ? (
                    <EmojiEventsIcon sx={{ color: medalColors[i], fontSize: i === 0 ? 28 : 22 }} />
                  ) : (
                    <Typography color="text.secondary">{i + 1}</Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Typography fontWeight={i < 3 ? 600 : 400}>{r.name}</Typography>
                </TableCell>
                <TableCell align="right">
                  <Chip
                    label={`${r.total_points > 0 ? '+' : ''}${r.total_points.toLocaleString()}`}
                    size="small"
                    color={r.total_points > 0 ? 'success' : r.total_points < 0 ? 'error' : 'default'}
                    sx={{ fontFamily: 'monospace', fontWeight: 700 }}
                  />
                </TableCell>
                <TableCell align="center">
                  <Typography color="text.secondary">{r.total_claims}</Typography>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
}
