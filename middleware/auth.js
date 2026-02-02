const jwt = require('jsonwebtoken');
const Utilisateur = require('../models/Utilisateur');

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ error: 'Accès refusé. Token manquant.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'votre_secret');
    const utilisateur = await Utilisateur.findById(decoded.id);
    
    if (!utilisateur) {
      return res.status(401).json({ error: 'Token invalide.' });
    }

    req.utilisateur = utilisateur;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Token invalide.' });
  }
};

const requireRole = (role) => {
  return (req, res, next) => {
    if (req.utilisateur.role !== role) {
      return res.status(403).json({ error: 'Accès interdit. Rôle insuffisant.' });
    }
    next();
  };
};

module.exports = { auth, requireRole };