const express = require("express");
const router = express.Router();
const pool = require("../config/database");

// GET tous les apprentis
router.get("/", async (req, res) => {
  try {
    console.log("📋 Récupération de tous les apprentis");

    const query = `
      SELECT *, 
             EXTRACT(YEAR FROM AGE(CURRENT_DATE, date_naissance)) as age
      FROM apprenti 
      ORDER BY nom, prenom
    `;
    const result = await pool.query(query);

    console.log(`✅ ${result.rows.length} apprentis trouvés`);
    res.json(result.rows);
  } catch (error) {
    console.error("❌ Erreur lors de la récupération des apprentis:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// GET un apprenti par ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🔍 Recherche de l'apprenti ID: ${id}`);

    const query = `
      SELECT *, 
             EXTRACT(YEAR FROM AGE(CURRENT_DATE, date_naissance)) as age
      FROM apprenti 
      WHERE id_apprenti = $1
    `;
    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Apprenti non trouvé" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("❌ Erreur lors de la récupération de l'apprenti:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// GET apprenti par email
router.get("/email/:email", async (req, res) => {
  try {
    const { email } = req.params;
    console.log(`🔍 Recherche de l'apprenti: ${email}`);

    const query = "SELECT * FROM apprenti WHERE email = $1";
    const result = await pool.query(query, [email]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Apprenti non trouvé" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("❌ Erreur lors de la récupération de l'apprenti:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// GET apprentis par statut
router.get("/statut/:statut", async (req, res) => {
  try {
    const { statut } = req.params;
    console.log(`🔍 Recherche des apprentis avec statut: ${statut}`);

    const query =
      "SELECT * FROM apprenti WHERE statut = $1 ORDER BY nom, prenom";
    const result = await pool.query(query, [statut]);

    res.json(result.rows);
  } catch (error) {
    console.error("❌ Erreur lors de la récupération des apprentis:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// POST créer un nouvel apprenti
router.post("/", async (req, res) => {
  try {
    const {
      id_apprenti,
      nom,
      prenom,
      date_naissance,
      sexe,
      adresse,
      telephone,
      email,
      niveau_etude,
      situation_professionnelle,
    } = req.body;

    console.log("➕ Création d'un nouvel apprenti:", {
      id_apprenti,
      nom,
      prenom,
      email,
    });

    // Validation des données
    if (!nom || !prenom || !date_naissance || !sexe || !adresse || !email) {
      return res.status(400).json({
        error:
          "Les champs nom, prénom, date de naissance, sexe, adresse et email sont obligatoires",
      });
    }

    // Vérifier si l'email existe déjà
    const existingApprenti = await pool.query(
      "SELECT * FROM apprenti WHERE email = $1",
      [email]
    );

    if (existingApprenti.rows.length > 0) {
      return res.status(409).json({
        error: "Cet email est déjà utilisé par un apprenti",
      });
    }

    // Vérifier si l'ID existe déjà (si fourni)
    if (id_apprenti) {
      const existingId = await pool.query(
        "SELECT * FROM apprenti WHERE id_apprenti = $1",
        [id_apprenti]
      );

      if (existingId.rows.length > 0) {
        return res.status(409).json({
          error: "Cet ID apprenti est déjà utilisé",
        });
      }
    }

    // Générer un ID unique si non fourni
    let finalId = id_apprenti;
    if (!finalId) {
      const lastApprenti = await pool.query(
        "SELECT id_apprenti FROM apprenti WHERE id_apprenti LIKE 'APR-%' ORDER BY id_apprenti DESC LIMIT 1"
      );

      finalId = "APR-001";
      if (lastApprenti.rows.length > 0) {
        const lastId = lastApprenti.rows[0].id_apprenti;
        const lastNumber = parseInt(lastId.split("-")[1]) || 0;
        finalId = `APR-${(lastNumber + 1).toString().padStart(3, "0")}`;
      }
    }

    // Validation de la date de naissance
    const birthDate = new Date(date_naissance);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();

    if (
      monthDiff < 0 ||
      (monthDiff === 0 && today.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    if (age < 16) {
      return res.status(400).json({
        error: "L'apprenti doit avoir au moins 16 ans",
      });
    }

    if (age > 60) {
      return res.status(400).json({
        error: "L'apprenti ne peut pas avoir plus de 60 ans",
      });
    }

    // Créer l'apprenti
    const nouvelApprenti = await pool.query(
      `INSERT INTO apprenti (
        id_apprenti, nom, prenom, date_naissance, sexe, adresse, 
        telephone, email, niveau_etude, situation_professionnelle, statut
      ) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'actif') 
       RETURNING id_apprenti, nom, prenom, date_naissance, sexe, adresse, 
                telephone, email, niveau_etude, situation_professionnelle, 
                statut, date_inscription`,
      [
        finalId,
        nom,
        prenom,
        date_naissance,
        sexe,
        adresse,
        telephone,
        email,
        niveau_etude,
        situation_professionnelle,
      ]
    );

    console.log("✅ Apprenti créé avec succès:", finalId);
    res.status(201).json(nouvelApprenti.rows[0]);
  } catch (error) {
    console.error("❌ Erreur lors de la création de l'apprenti:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// PUT mettre à jour un apprenti
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    console.log(`✏️ Mise à jour de l'apprenti ID: ${id}`, updates);

    // Vérifier si l'apprenti existe
    const existingApprenti = await pool.query(
      "SELECT * FROM apprenti WHERE id_apprenti = $1",
      [id]
    );

    if (existingApprenti.rows.length === 0) {
      return res.status(404).json({ error: "Apprenti non trouvé" });
    }

    // Vérifier si l'email est déjà utilisé par un autre apprenti
    if (updates.email) {
      const existingEmail = await pool.query(
        "SELECT * FROM apprenti WHERE email = $1 AND id_apprenti != $2",
        [updates.email, id]
      );

      if (existingEmail.rows.length > 0) {
        return res.status(409).json({
          error: "Cet email est déjà utilisé par un autre apprenti",
        });
      }
    }

    // Validation de la date de naissance si fournie
    if (updates.date_naissance) {
      const birthDate = new Date(updates.date_naissance);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();

      if (
        monthDiff < 0 ||
        (monthDiff === 0 && today.getDate() < birthDate.getDate())
      ) {
        age--;
      }

      if (age < 16) {
        return res.status(400).json({
          error: "L'apprenti doit avoir au moins 16 ans",
        });
      }

      if (age > 60) {
        return res.status(400).json({
          error: "L'apprenti ne peut pas avoir plus de 60 ans",
        });
      }
    }

    // Construire la requête de mise à jour dynamiquement
    const setClauses = [];
    const values = [];
    let paramCount = 1;

    Object.keys(updates).forEach((key) => {
      if (key !== "id_apprenti") {
        // Exclure l'ID de la mise à jour
        setClauses.push(`${key} = $${paramCount}`);
        values.push(updates[key]);
        paramCount++;
      }
    });

    if (setClauses.length === 0) {
      return res.status(400).json({ error: "Aucune donnée à mettre à jour" });
    }

    values.push(id); // Ajouter l'ID à la fin pour la clause WHERE

    const query = `
      UPDATE apprenti 
      SET ${setClauses.join(", ")} 
      WHERE id_apprenti = $${paramCount} 
      RETURNING id_apprenti, nom, prenom, date_naissance, sexe, adresse, 
                telephone, email, niveau_etude, situation_professionnelle, 
                statut, date_inscription
    `;

    const apprentiModifie = await pool.query(query, values);

    console.log("✅ Apprenti modifié avec succès");
    res.json(apprentiModifie.rows[0]);
  } catch (error) {
    console.error("❌ Erreur lors de la modification de l'apprenti:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// DELETE supprimer un apprenti
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🗑️ Suppression de l'apprenti ID: ${id}`);

    // Vérifier si l'apprenti existe
    const existingApprenti = await pool.query(
      "SELECT * FROM apprenti WHERE id_apprenti = $1",
      [id]
    );

    if (existingApprenti.rows.length === 0) {
      return res.status(404).json({ error: "Apprenti non trouvé" });
    }

    // Vérifier si l'apprenti est associé à des inscriptions
    const inscriptionsAssociees = await pool.query(
      "SELECT COUNT(*) FROM inscription WHERE id_apprenti = $1",
      [id]
    );

    if (parseInt(inscriptionsAssociees.rows[0].count) > 0) {
      return res.status(409).json({
        error:
          "Impossible de supprimer cet apprenti car il est associé à des inscriptions",
      });
    }

    // Vérifier si l'apprenti est associé à des notes
    const notesAssociees = await pool.query(
      "SELECT COUNT(*) FROM note WHERE id_apprenti = $1",
      [id]
    );

    if (parseInt(notesAssociees.rows[0].count) > 0) {
      return res.status(409).json({
        error:
          "Impossible de supprimer cet apprenti car il est associé à des notes",
      });
    }

    // Vérifier si l'apprenti est associé à des présences
    const presencesAssociees = await pool.query(
      "SELECT COUNT(*) FROM presence WHERE id_apprenti = $1",
      [id]
    );

    if (parseInt(presencesAssociees.rows[0].count) > 0) {
      return res.status(409).json({
        error:
          "Impossible de supprimer cet apprenti car il est associé à des présences",
      });
    }

    // Vérifier si l'apprenti est associé à des suivis pratiques
    const suivisAssocies = await pool.query(
      "SELECT COUNT(*) FROM suivi_pratique WHERE id_apprenti = $1",
      [id]
    );

    if (parseInt(suivisAssocies.rows[0].count) > 0) {
      return res.status(409).json({
        error:
          "Impossible de supprimer cet apprenti car il est associé à des suivis pratiques",
      });
    }

    // Vérifier si l'apprenti est associé à des certificats
    const certificatsAssocies = await pool.query(
      "SELECT COUNT(*) FROM certificat WHERE id_apprenti = $1",
      [id]
    );

    if (parseInt(certificatsAssocies.rows[0].count) > 0) {
      return res.status(409).json({
        error:
          "Impossible de supprimer cet apprenti car il est associé à des certificats",
      });
    }

    await pool.query("DELETE FROM apprenti WHERE id_apprenti = $1", [id]);

    console.log("✅ Apprenti supprimé avec succès");
    res.status(204).send();
  } catch (error) {
    console.error("❌ Erreur lors de la suppression de l'apprenti:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// GET statistiques des apprentis
router.get("/stats/compte", async (req, res) => {
  try {
    console.log("📊 Récupération des statistiques des apprentis");

    const totalQuery = "SELECT COUNT(*) as total FROM apprenti";
    const statutQuery =
      "SELECT statut, COUNT(*) as count FROM apprenti GROUP BY statut";
    const recentQuery = `
      SELECT COUNT(*) as recent 
      FROM apprenti 
      WHERE date_inscription >= CURRENT_DATE - INTERVAL '30 days'
    `;

    const [totalResult, statutResult, recentResult] = await Promise.all([
      pool.query(totalQuery),
      pool.query(statutQuery),
      pool.query(recentQuery),
    ]);

    const stats = {
      total: parseInt(totalResult.rows[0].total),
      parStatut: statutResult.rows,
      recents: parseInt(recentResult.rows[0].recent),
    };

    res.json(stats);
  } catch (error) {
    console.error("❌ Erreur lors de la récupération des statistiques:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

module.exports = router;
