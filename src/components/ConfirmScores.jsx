import React, { useState, useEffect } from 'react';
import {
  Typography, Box, Paper, Button, Chip, Stack,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import { api } from '../api';

export default function ConfirmScores({ user, showToast }) {
  const [claims, setClaims] = useState([]);

  const loadClaims = async () => {
    setClaims(await api.getClaims('pending'));
  };

  useEffect(() => { loadClaims(); }, []);

  const handleAction = async (claimId, status) => {
    try {
      await api.updateClaim(claimId, status);
      showToast(status === 'confirmed' ? 'Score confirmed!' : 'Claim denied.');
      loadClaims();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // Filter out the current user's own claims (they can't confirm their own)
  const otherClaims = claims.filter(c => c.player_id !== user.id);
  const ownClaims = claims.filter(c => c.player_id === user.id);

  return (
    <>
      <Typography variant="h5" sx={{ mb: 2, color: 'primary.main' }}>Pending Claims</Typography>

      {otherClaims.length === 0 && ownClaims.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
          <Typography>No pending claims. All caught up!</Typography>
        </Box>
      ) : (
        <>
          {otherClaims.length > 0 && (
            <Stack spacing={1.5} sx={{ mb: 3 }}>
              {otherClaims.map(c => (
                <Paper key={c.id} sx={{ p: 2, border: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }} elevation={0}>
                  <Box sx={{ flex: 1, minWidth: 200 }}>
                    <Typography fontWeight={600} color="primary.main">{c.player_name}</Typography>
                    <Typography>{c.activity_name}</Typography>
                    <Chip
                      label={`${c.points > 0 ? '+' : ''}${c.points.toLocaleString()} pts`}
                      size="small"
                      color={c.points > 0 ? 'success' : 'error'}
                      sx={{ fontFamily: 'monospace', fontWeight: 700, mt: 0.5 }}
                    />
                    {c.notes && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontStyle: 'italic' }}>
                        "{c.notes}"
                      </Typography>
                    )}
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                      {new Date(c.claimed_at + 'Z').toLocaleString()}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1}>
                    <Button variant="contained" color="success" startIcon={<CheckCircleIcon />} onClick={() => handleAction(c.id, 'confirmed')}>
                      Confirm
                    </Button>
                    <Button variant="contained" color="error" startIcon={<CancelIcon />} onClick={() => handleAction(c.id, 'denied')}>
                      Deny
                    </Button>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}

          {ownClaims.length > 0 && (
            <>
              <Typography variant="h6" sx={{ mb: 1.5, color: 'text.secondary' }}>Your Pending Claims (waiting for teammate confirmation)</Typography>
              <Stack spacing={1.5}>
                {ownClaims.map(c => (
                  <Paper key={c.id} sx={{ p: 2, border: 1, borderColor: 'divider', opacity: 0.7 }} elevation={0}>
                    <Typography>{c.activity_name}</Typography>
                    <Chip
                      label={`${c.points > 0 ? '+' : ''}${c.points.toLocaleString()} pts`}
                      size="small"
                      color={c.points > 0 ? 'success' : 'error'}
                      sx={{ fontFamily: 'monospace', fontWeight: 700, mt: 0.5 }}
                    />
                    {c.notes && (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontStyle: 'italic' }}>
                        "{c.notes}"
                      </Typography>
                    )}
                  </Paper>
                ))}
              </Stack>
            </>
          )}
        </>
      )}
    </>
  );
}
