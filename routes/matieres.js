const express = require("express");
const router = express.Router();
const Matiere = require("../models/Matiere");

// GET toutes les matières
router.get("/", async (req, res) => {
  try {
    console.log("📚 Récupération de toutes les matières");
    const matieres = await Matiere.findAll();
    console.log(`✅ ${matieres.length} matières trouvées`);
    res.json(matieres);
  } catch (error) {
    console.error("❌ Erreur récupération matières:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET une matière par ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🔍 Récupération matière ID: ${id}`);

    const matiere = await Matiere.findById(id);
    if (!matiere) {
      return res.status(404).json({ error: "Matière non trouvée" });
    }

    res.json(matiere);
  } catch (error) {
    console.error("❌ Erreur récupération matière:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET matières d'une formation
router.get("/formation/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📖 Récupération matières pour formation: ${id}`);

    const matieres = await Matiere.findByFormation(id);
    console.log(`✅ ${matieres.length} matières trouvées pour la formation`);
    res.json(matieres);
  } catch (error) {
    console.error("❌ Erreur récupération matières formation:", error);
    res.status(500).json({ error: error.message });
  }
});


// POST créer une matière
router.post("/", async (req, res) => {
  try {
    console.log("📥 Données reçues pour création matière:", req.body);

    // Validation des données requises
    const requiredFields = [
      "nom_matiere",
      "coefficient",
      "description",
      "id_formation",
    ];
    const missingFields = requiredFields.filter((field) => !req.body[field]);

    if (missingFields.length > 0) {
      console.log("❌ Champs manquants:", missingFields);
      return res.status(400).json({
        error: `Champs manquants: ${missingFields.join(", ")}`,
      });
    }

    // Validation du coefficient
    if (req.body.coefficient < 1 || req.body.coefficient > 10) {
      return res.status(400).json({
        error: "Le coefficient doit être entre 1 et 10",
      });
    }

    // Vérifier si le nom existe déjà pour cette formation
    const nomExists = await Matiere.checkNomExists(
      req.body.nom_matiere,
      req.body.id_formation
    );
    if (nomExists) {
      return res.status(409).json({
        error: "Une matière avec ce nom existe déjà pour cette formation",
      });
    }

    const nouvelleMatiere = await Matiere.create(req.body);
    console.log("✅ Matière créée avec succès:", nouvelleMatiere.id_matiere);
    res.status(201).json(nouvelleMatiere);
  } catch (error) {
    console.error("❌ Erreur création matière:", error);

    // Gestion spécifique des erreurs de clé étrangère
    if (error.message.includes("foreign key constraint")) {
      return res.status(400).json({
        error: "La formation spécifiée n'existe pas",
      });
    }

    res.status(400).json({ error: error.message });
  }
});

// PUT mettre à jour une matière
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📥 Mise à jour matière ID: ${id}`, req.body);

    // Vérifier si la matière existe
    const existingMatiere = await Matiere.findById(id);
    if (!existingMatiere) {
      return res.status(404).json({ error: "Matière non trouvée" });
    }

    // Validation du coefficient si fourni
    if (
      req.body.coefficient &&
      (req.body.coefficient < 1 || req.body.coefficient > 10)
    ) {
      return res.status(400).json({
        error: "Le coefficient doit être entre 1 et 10",
      });
    }

    // Vérifier si le nom existe déjà pour cette formation (exclure l'actuel)
    if (req.body.nom_matiere && req.body.id_formation) {
      const nomExists = await Matiere.checkNomExists(
        req.body.nom_matiere,
        req.body.id_formation,
        id
      );
      if (nomExists) {
        return res.status(409).json({
          error: "Une matière avec ce nom existe déjà pour cette formation",
        });
      }
    }

    const matiere = await Matiere.update(id, req.body);
    console.log("✅ Matière mise à jour:", matiere.id_matiere);
    res.json(matiere);
  } catch (error) {
    console.error("❌ Erreur mise à jour matière:", error);
    res.status(400).json({ error: error.message });
  }
});

// DELETE supprimer une matière
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🗑️ Suppression matière ID: ${id}`);

    const result = await Matiere.delete(id);
    if (!result) {
      return res.status(404).json({ error: "Matière non trouvée" });
    }

    console.log("✅ Matière supprimée avec succès");
    res.json({
      message: "Matière supprimée avec succès",
      id: result.id_matiere,
    });
  } catch (error) {
    console.error("❌ Erreur suppression matière:", error);

    // Gestion des contraintes d'intégrité référentielle
    if (error.message.includes("violates foreign key constraint")) {
      return res.status(409).json({
        error:
          "Impossible de supprimer cette matière car elle est utilisée dans des notes",
      });
    }

    res.status(500).json({ error: error.message });
  }
});

// GET notes d'une matière
router.get("/:id/notes", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📊 Récupération notes pour matière: ${id}`);

    const notes = await Matiere.getNotes(id);
    console.log(`✅ ${notes.length} notes trouvées`);
    res.json(notes);
  } catch (error) {
    console.error("❌ Erreur récupération notes:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET statistiques des notes d'une matière
router.get("/:id/statistiques-notes", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📈 Récupération statistiques notes pour matière: ${id}`);

    const statistiques = await Matiere.getStatistiquesNotes(id);
    res.json(statistiques);
  } catch (error) {
    console.error("❌ Erreur récupération statistiques:", error);
    res.status(500).json({ error: error.message });
  }
});

// RECHERCHE de matières
router.get("/search/:term", async (req, res) => {
  try {
    const { term } = req.params;
    console.log(`🔎 Recherche matières: ${term}`);

    const matieres = await Matiere.search(term);
    console.log(`✅ ${matieres.length} matières trouvées pour la recherche`);
    res.json(matieres);
  } catch (error) {
    console.error("❌ Erreur recherche matières:", error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;