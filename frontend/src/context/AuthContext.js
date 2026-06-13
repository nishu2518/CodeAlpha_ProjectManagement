import React, { createContext, useContext, useState, useEffect } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, updateProfile } from 'firebase/auth';
import { auth } from '../firebase';
import axios from 'axios';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const setToken = async (firebaseUser) => {
    if (firebaseUser) {
      const token = await firebaseUser.getIdToken();
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  };

  useEffect(() => {
    return onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        await setToken(firebaseUser);
        setUser({ uid: firebaseUser.uid, name: firebaseUser.displayName, email: firebaseUser.email });
      } else {
        setUser(null);
      }
      setLoading(false);
    });
  }, []);

  const getToken = async () => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) return null;
    const token = await firebaseUser.getIdToken(true);
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    return token;
  };

  const register = async (name, email, password) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await setToken(cred.user);
    await axios.post('/api/users', { name });
    setUser({ uid: cred.user.uid, name, email });
  };

  const login = async (email, password) => {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    await setToken(cred.user);
    setUser({ uid: cred.user.uid, name: cred.user.displayName, email: cred.user.email });
  };

  const logout = async () => {
    await signOut(auth);
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, register, getToken, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
