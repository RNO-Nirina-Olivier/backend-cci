const express = require('express');
const router = express.Router();
const SuiviPratique = require('../models/SuiviPratique');

// GET /api/suivi-pratiques - Récupérer tous les suivis
router.get('/', async (req, res) => {
  try {
    console.log('📥 GET /api/suivi-pratiques - Récupération de tous les suivis');
    const suivis = await SuiviPratique.findAll();
    
    res.json({
      success: true,
      data: suivis,
      message: `${suivis.length} suivi(s) trouvé(s)`
    });
  } catch (error) {
    console.error('❌ Erreur GET /api/suivi-pratiques:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la récupération des suivis'
    });
  }
});

// GET /api/suivi-pratiques/formulaire/donnees - Données pour le formulaire
router.get('/formulaire/donnees', async (req, res) => {
  try {
    console.log('📥 GET /api/suivi-pratiques/formulaire/donnees');
    const donnees = await SuiviPratique.getDonneesFormulaire();
    
    res.json({
      success: true,
      data: donnees,
      message: 'Données du formulaire récupérées avec succès'
    });
  } catch (error) {
    console.error('❌ Erreur GET /formulaire/donnees:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la récupération des données du formulaire'
    });
  }
});

// GET /api/suivi-pratiques/generate-id - Générer un nouvel ID
router.get('/generate-id', async (req, res) => {
  try {
    console.log('📥 GET /api/suivi-pratiques/generate-id');
    const id_suivi = await SuiviPratique.generateSuiviId();
    
    res.json({
      success: true,
      data: { id_suivi },
      message: 'ID généré avec succès'
    });
  } catch (error) {
    console.error('❌ Erreur GET /generate-id:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la génération de l\'ID'
    });
  }
});

// GET /api/suivi-pratiques/:id - Récupérer un suivi par ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📥 GET /api/suivi-pratiques/${id}`);
    
    const suivi = await SuiviPratique.findById(id);
    
    if (!suivi) {
      return res.status(404).json({
        success: false,
        error: 'Suivi non trouvé',
        message: `Le suivi avec l'ID ${id} n'existe pas`
      });
    }
    
    res.json({
      success: true,
      data: suivi,
      message: 'Suivi récupéré avec succès'
    });
  } catch (error) {
    console.error(`❌ Erreur GET /api/suivi-pratiques/${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la récupération du suivi'
    });
  }
});

// POST /api/suivi-pratiques - Créer un nouveau suivi
router.post('/', async (req, res) => {
  try {
    console.log('📥 POST /api/suivi-pratiques - Création suivi');
    const suiviData = req.body;
    
    // Validation des données requises
    const requiredFields = ['id_apprenti', 'id_formation', 'entreprise', 'adresse_entreprise', 'encadrant', 'date_debut', 'date_fin'];
    const missingFields = requiredFields.filter(field => !suiviData[field]);
    
    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Champs manquants: ${missingFields.join(', ')}`,
        message: 'Données incomplètes'
      });
    }
    
    // Générer un ID si non fourni
    if (!suiviData.id_suivi) {
      suiviData.id_suivi = await SuiviPratique.generateSuiviId();
    }
    
    const nouveauSuivi = await SuiviPratique.create(suiviData);
    
    res.status(201).json({
      success: true,
      data: nouveauSuivi,
      message: 'Suivi créé avec succès'
    });
  } catch (error) {
    console.error('❌ Erreur POST /api/suivi-pratiques:', error);
    
    if (error.message.includes('professionnel dual')) {
      return res.status(400).json({
        success: false,
        error: error.message,
        message: 'Type de formation non éligible'
      });
    }
    
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la création du suivi'
    });
  }
});

// PUT /api/suivi-pratiques/:id - Mettre à jour un suivi
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    console.log(`📥 PUT /api/suivi-pratiques/${id}`, updates);
    
    // Ne pas permettre la modification de l'ID
    if (updates.id_suivi) {
      delete updates.id_suivi;
    }
    
    const suiviModifie = await SuiviPratique.update(id, updates);
    
    if (!suiviModifie) {
      return res.status(404).json({
        success: false,
        error: 'Suivi non trouvé',
        message: `Le suivi avec l'ID ${id} n'existe pas`
      });
    }
    
    res.json({
      success: true,
      data: suiviModifie,
      message: 'Suivi modifié avec succès'
    });
  } catch (error) {
    console.error(`❌ Erreur PUT /api/suivi-pratiques/${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la modification du suivi'
    });
  }
});

// DELETE /api/suivi-pratiques/:id - Supprimer un suivi
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📥 DELETE /api/suivi-pratiques/${id}`);
    
    const suiviSupprime = await SuiviPratique.delete(id);
    
    if (!suiviSupprime) {
      return res.status(404).json({
        success: false,
        error: 'Suivi non trouvé',
        message: `Le suivi avec l'ID ${id} n'existe pas`
      });
    }
    
    res.json({
      success: true,
      data: { id_suivi: suiviSupprime.id_suivi },
      message: 'Suivi supprimé avec succès'
    });
  } catch (error) {
    console.error(`❌ Erreur DELETE /api/suivi-pratiques/${req.params.id}:`, error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la suppression du suivi'
    });
  }
});

// GET /api/suivi-pratiques/apprenti/:id_apprenti - Suivis par apprenti
router.get('/apprenti/:id_apprenti', async (req, res) => {
  try {
    const { id_apprenti } = req.params;
    console.log(`📥 GET /api/suivi-pratiques/apprenti/${id_apprenti}`);
    
    const suivis = await SuiviPratique.findByApprenti(id_apprenti);
    
    res.json({
      success: true,
      data: suivis,
      message: `${suivis.length} suivi(s) trouvé(s) pour cet apprenti`
    });
  } catch (error) {
    console.error(`❌ Erreur GET /api/suivi-pratiques/apprenti/${req.params.id_apprenti}:`, error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la récupération des suivis de l\'apprenti'
    });
  }
});

// GET /api/suivi-pratiques/formation/:id_formation - Suivis par formation
router.get('/formation/:id_formation', async (req, res) => {
  try {
    const { id_formation } = req.params;
    console.log(`📥 GET /api/suivi-pratiques/formation/${id_formation}`);
    
    const suivis = await SuiviPratique.findByFormation(id_formation);
    
    res.json({
      success: true,
      data: suivis,
      message: `${suivis.length} suivi(s) trouvé(s) pour cette formation`
    });
  } catch (error) {
    console.error(`❌ Erreur GET /api/suivi-pratiques/formation/${req.params.id_formation}:`, error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la récupération des suivis de la formation'
    });
  }
});

// GET /api/suivi-pratiques/apprenti/:id_apprenti/check-en-cours - Vérifier suivi en cours
router.get('/apprenti/:id_apprenti/check-en-cours', async (req, res) => {
  try {
    const { id_apprenti } = req.params;
    console.log(`📥 GET /api/suivi-pratiques/apprenti/${id_apprenti}/check-en-cours`);
    
    const hasSuiviEnCours = await SuiviPratique.checkSuiviEnCours(id_apprenti);
    
    res.json({
      success: true,
      data: { hasSuiviEnCours },
      message: hasSuiviEnCours ? 'L\'apprenti a un suivi en cours' : 'L\'apprenti n\'a pas de suivi en cours'
    });
  } catch (error) {
    console.error(`❌ Erreur GET /check-en-cours:`, error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la vérification du suivi en cours'
    });
  }
});

// GET /api/suivi-pratiques/formation/:id_formation/check-eligible - Vérifier éligibilité formation
router.get('/formation/:id_formation/check-eligible', async (req, res) => {
  try {
    const { id_formation } = req.params;
    console.log(`📥 GET /api/suivi-pratiques/formation/${id_formation}/check-eligible`);
    
    const result = await SuiviPratique.checkFormationEligible(id_formation);
    
    res.json({
      success: true,
      data: result,
      message: result.isEligible ? 'Formation éligible' : 'Formation non éligible'
    });
  } catch (error) {
    console.error(`❌ Erreur GET /check-eligible:`, error);
    res.status(500).json({
      success: false,
      error: error.message,
      message: 'Erreur lors de la vérification de l\'éligibilité'
    });
  }
});

module.exports = router;