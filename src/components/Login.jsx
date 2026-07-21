import React, { useState } from 'react';
import { Typography, TextField, Button, Paper, Box, Tabs, Tab } from '@mui/material';
import LoginIcon from '@mui/icons-material/Login';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import { api, saveAuth } from '../api';

export default function Login({ onLogin, showToast }) {
  const [mode, setMode] = useState(0); // 0 = login, 1 = register
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !password) {
      showToast('Name and password are required', 'error');
      return;
    }
    try {
      const result = mode === 0
        ? await api.login(name.trim(), password)
        : await api.register(name.trim(), password);
      saveAuth(result.token, result.user);
      onLogin(result.user);
      showToast(mode === 0 ? `Welcome back, ${result.user.name}!` : `Welcome, ${result.user.name}!`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <>
      <Paper sx={{ border: 1, borderColor: 'divider', overflow: 'hidden' }} elevation={0}>
        <Tabs value={mode} onChange={(_, v) => setMode(v)} variant="fullWidth">
          <Tab label="Login" />
          <Tab label="Register" />
        </Tabs>
        <Box component="form" onSubmit={handleSubmit} sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={mode === 0 ? 'Enter your name or admin' : 'Choose a player name'}
            fullWidth
            autoFocus
          />
          <TextField
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            fullWidth
          />
          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            startIcon={mode === 0 ? <LoginIcon /> : <PersonAddIcon />}
          >
            {mode === 0 ? 'Login' : 'Register'}
          </Button>
        </Box>
      </Paper>
    </>
  );
}
