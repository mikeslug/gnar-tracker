import React, { useState, useEffect, useCallback } from 'react';
import { ThemeProvider, CssBaseline, Box, Container, Tabs, Tab, Typography, Snackbar, Alert, Button } from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import theme from './theme';
import { api, loadAuth, clearAuth } from './api';
import Login from './components/Login';
import Leaderboard from './components/Leaderboard';
import SubmitScore from './components/SubmitScore';
import ConfirmScores from './components/ConfirmScores';
import Activities from './components/Activities';
import AdminPanel from './components/AdminPanel';

export default function App() {
  const [user, setUser] = useState(null);
  const [tab, setTab] = useState(0);
  const [activities, setActivities] = useState([]);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  // Restore session on load
  useEffect(() => {
    const saved = loadAuth();
    if (saved) {
      api.getMe().then(u => setUser(u)).catch(() => { clearAuth(); });
    }
  }, []);

  const refreshActivities = useCallback(async () => {
    setActivities(await api.getActivities());
  }, []);

  useEffect(() => { refreshActivities(); }, [refreshActivities]);

  const showToast = (message, severity = 'success') => {
    setToast({ open: true, message, severity });
  };

  const handleLogin = (u) => {
    setUser(u);
    setTab(0);
  };

  const handleLogout = async () => {
    try { await api.logout(); } catch {}
    clearAuth();
    setUser(null);
    setTab(0);
  };

  // Tab config based on role
  const isAdmin = user?.isAdmin;
  const isPlayer = user && !user.isAdmin;

  const tabs = [
    { label: 'Leaderboard', show: true },
    { label: 'Submit Score', show: isPlayer },
    { label: 'Confirm Scores', show: isPlayer },
    { label: 'Activities', show: true },
    { label: 'Admin', show: isAdmin },
  ];
  const visibleTabs = tabs.filter(t => t.show);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{
        background: 'linear-gradient(135deg, #1a237e 0%, #0d47a1 50%, #01579b 100%)',
        borderBottom: '3px solid #4fc3f7',
        textAlign: 'center',
        py: 3,
        position: 'relative',
      }}>
        <Typography variant="h2" sx={{
          fontWeight: 700,
          letterSpacing: '0.3em',
          color: '#ffd54f',
          textShadow: '0 2px 10px rgba(255,213,79,0.3)',
        }}>
          G.N.A.R.
        </Typography>
        <Typography variant="body2" sx={{ color: '#4fc3f7', letterSpacing: '0.1em' }}>
          Gaffney's Numerical Assessment of Radness
        </Typography>
        {user && (
          <Box sx={{ position: 'absolute', top: 12, right: 16, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="body2" sx={{ color: '#fff', opacity: 0.8 }}>
              {user.isAdmin ? 'Admin' : user.name}
            </Typography>
            <Button size="small" onClick={handleLogout} sx={{ color: '#fff', minWidth: 'auto' }} startIcon={<LogoutIcon />}>
              Logout
            </Button>
          </Box>
        )}
      </Box>

      {!user ? (
        <Container maxWidth="sm" sx={{ py: 4 }}>
          <Login onLogin={handleLogin} showToast={showToast} />
        </Container>
      ) : (
        <>
          <Box sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider', position: 'sticky', top: 0, zIndex: 100 }}>
            <Container maxWidth="md">
              <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" textColor="primary" indicatorColor="primary">
                {visibleTabs.map((t, i) => <Tab key={i} label={t.label} />)}
              </Tabs>
            </Container>
          </Box>

          <Container maxWidth="md" sx={{ py: 3 }}>
            {visibleTabs[tab]?.label === 'Leaderboard' && <Leaderboard />}
            {visibleTabs[tab]?.label === 'Submit Score' && <SubmitScore activities={activities} showToast={showToast} />}
            {visibleTabs[tab]?.label === 'Confirm Scores' && <ConfirmScores user={user} showToast={showToast} />}
            {visibleTabs[tab]?.label === 'Activities' && <Activities activities={activities} isAdmin={isAdmin} onRefresh={refreshActivities} showToast={showToast} />}
            {visibleTabs[tab]?.label === 'Admin' && <AdminPanel showToast={showToast} />}
          </Container>
        </>
      )}

      <Box sx={{ textAlign: 'center', py: 3, color: 'text.secondary', fontStyle: 'italic' }}>
        <Typography variant="body2">In memory of Shane McConkey. Send it.</Typography>
      </Box>

      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={() => setToast(t => ({ ...t, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={toast.severity} variant="filled" onClose={() => setToast(t => ({ ...t, open: false }))}>
          {toast.message}
        </Alert>
      </Snackbar>
    </ThemeProvider>
  );
}
