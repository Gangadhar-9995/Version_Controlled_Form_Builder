import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { api, setAccessToken } from '../api/client.js';

export const login = createAsyncThunk('auth/login', async (credentials, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/auth/login', credentials);
    setAccessToken(data.data.accessToken);
    return data.data.user;
  } catch (error) {
    return rejectWithValue(error.response?.data?.error?.message || 'Sign in failed');
  }
});

export const register = createAsyncThunk('auth/register', async (details, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/auth/register', details);
    setAccessToken(data.data.accessToken);
    return data.data.user;
  } catch (error) {
    return rejectWithValue(error.response?.data?.error?.message || 'Registration failed');
  }
});

export const loadMe = createAsyncThunk('auth/me', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/auth/me');
    return data.data;
  } catch {
    return rejectWithValue(null);
  }
});

export const logout = createAsyncThunk('auth/logout', async () => {
  await api.post('/auth/logout').catch(() => {});
  setAccessToken(null);
});

const authSlice = createSlice({
  name: 'auth',
  initialState: { user: null, loading: false, initialized: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addMatcher(
        (action) =>
          [login.pending.type, register.pending.type, loadMe.pending.type].includes(action.type),
        (state) => {
          state.loading = true;
          state.error = null;
        },
      )
      .addMatcher(
        (action) =>
          [login.fulfilled.type, register.fulfilled.type, loadMe.fulfilled.type].includes(action.type),
        (state, action) => {
          state.loading = false;
          state.initialized = true;
          state.user = action.payload;
        },
      )
      .addMatcher(
        (action) =>
          [login.rejected.type, register.rejected.type, loadMe.rejected.type].includes(action.type),
        (state, action) => {
          state.loading = false;
          state.initialized = true;
          state.error = action.payload;
          if (action.type === loadMe.rejected.type) state.user = null;
        },
      )
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.initialized = true;
      });
  },
});

export default authSlice.reducer;
