const express = require("express");
const router = express.Router();
const pool = require("../config/database");

// GET tous les utilisateurs
router.get("/", async (req, res) => {
  try {
    console.log("📋 Récupération de tous les utilisateurs");

    const query = "SELECT * FROM utilisateur ORDER BY date_creation DESC";
    const result = await pool.query(query);

    console.log(`✅ ${result.rows.length} utilisateurs trouvés`);
    res.json(result.rows);
  } catch (error) {
    console.error("❌ Erreur lors de la récupération des utilisateurs:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// GET un utilisateur par ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🔍 Recherche de l'utilisateur ID: ${id}`);

    const query = "SELECT * FROM utilisateur WHERE id_user = $1";
    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Utilisateur non trouvé" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("❌ Erreur lors de la récupération de l'utilisateur:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// POST créer un nouvel utilisateur (SANS ROLE)
router.post("/", async (req, res) => {
  try {
    const { username, mot_de_passe, email, telephone } = req.body; // ❌ Nesorina 'role'

    console.log(" Création d'un nouvel utilisateur:", {
      username,
      email,
    });

    // Validation des données (sans role)
    if (!username || !mot_de_passe || !email) {
      return res.status(400).json({
        error: "Tous les champs obligatoires doivent être remplis",
      });
    }

    // Vérifier si l'utilisateur existe déjà
    const existingUser = await pool.query(
      "SELECT * FROM utilisateur WHERE username = $1 OR email = $2",
      [username, email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        error: "Ce nom d'utilisateur ou email est déjà utilisé",
      });
    }

    // Générer un ID unique
    const lastUser = await pool.query(
      "SELECT id_user FROM utilisateur WHERE id_user LIKE 'USER-%' ORDER BY id_user DESC LIMIT 1"
    );

    let nextId = "USER-001";
    if (lastUser.rows.length > 0) {
      const lastId = lastUser.rows[0].id_user;
      const lastNumber = parseInt(lastId.split("-")[1]) || 0;
      nextId = `USER-${(lastNumber + 1).toString().padStart(3, "0")}`;
    }

    // Créer l'utilisateur (SANS ROLE)
    const nouvelUtilisateur = await pool.query(
      `INSERT INTO utilisateur (id_user, username, mot_de_passe, email, telephone) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING id_user, username, email, telephone, date_creation`, // ❌ Nesorina 'role'
      [nextId, username, mot_de_passe, email, telephone] // ❌ Nesorina 'role'
    );

    console.log("✅ Utilisateur créé avec succès:", nextId);
    res.status(201).json(nouvelUtilisateur.rows[0]);
  } catch (error) {
    console.error("❌ Erreur lors de la création de l'utilisateur:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// PUT mettre à jour un utilisateur (SANS ROLE)
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    console.log(`✏️ Mise à jour de l'utilisateur ID: ${id}`, updates);

    // Vérifier si l'utilisateur existe
    const existingUser = await pool.query(
      "SELECT * FROM utilisateur WHERE id_user = $1",
      [id]
    );

    if (existingUser.rows.length === 0) {
      return res.status(404).json({ error: "Utilisateur non trouvé" });
    }

    // Construire la requête de mise à jour dynamiquement
    const setClauses = [];
    const values = [];
    let paramCount = 1;

    Object.keys(updates).forEach((key) => {
      if (key !== "id_user") {
        setClauses.push(`${key} = $${paramCount}`);
        values.push(updates[key]);
        paramCount++;
      }
    });

    if (setClauses.length === 0) {
      return res.status(400).json({ error: "Aucune donnée à mettre à jour" });
    }

    values.push(id);

    const query = `
      UPDATE utilisateur 
      SET ${setClauses.join(", ")} 
      WHERE id_user = $${paramCount} 
      RETURNING id_user, username, email, telephone, date_creation
    `; // ❌ Nesorina 'role'

    const utilisateurModifie = await pool.query(query, values);

    console.log("✅ Utilisateur modifié avec succès");
    res.json(utilisateurModifie.rows[0]);
  } catch (error) {
    console.error("❌ Erreur lors de la modification de l'utilisateur:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

// DELETE supprimer un utilisateur
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🗑️ Suppression de l'utilisateur ID: ${id}`);

    // Vérifier si l'utilisateur existe
    const existingUser = await pool.query(
      "SELECT * FROM utilisateur WHERE id_user = $1",
      [id]
    );

    if (existingUser.rows.length === 0) {
      return res.status(404).json({ error: "Utilisateur non trouvé" });
    }

    await pool.query("DELETE FROM utilisateur WHERE id_user = $1", [id]);

    console.log("✅ Utilisateur supprimé avec succès");
    res.status(204).send();
  } catch (error) {
    console.error("❌ Erreur lors de la suppression de l'utilisateur:", error);
    res.status(500).json({ error: "Erreur serveur" });
  }
});

module.exports = router;
