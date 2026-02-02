const pool = require("../config/database");
const PDFDocument = require("pdfkit");

class Certificat {
  // === CRUD OPERATIONS ===
  static async create(certificatData) {
    try {
      console.log(
        "📝 Données reçues pour création certificat:",
        certificatData
      );

      const {
        id_apprenti,
        id_formation,
        date_delivrance,
        numero_certificat,
        fichier_pdf,
        id_note = null,
        id_note_pratique = null,
      } = certificatData;

      // Validation des champs obligatoires
      if (
        !id_apprenti ||
        !id_formation ||
        !date_delivrance ||
        !numero_certificat
      ) {
        throw new Error("Tous les champs obligatoires ne sont pas remplis");
      }

      const id_certificat = `cert_${Date.now()}_${Math.random()
        .toString(36)
        .substr(2, 9)}`;

      const query = `
        INSERT INTO certificat (
          id_certificat, id_apprenti, id_formation, id_note, id_note_pratique,
          date_delivrance, numero_certificat, fichier_pdf
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
      `;

      const values = [
        id_certificat,
        id_apprenti,
        id_formation,
        id_note,
        id_note_pratique,
        date_delivrance,
        numero_certificat,
        fichier_pdf,
      ];

      console.log("📤 Requête SQL:", query);
      console.log("📦 Valeurs:", values);

      const result = await pool.query(query, values);
      console.log("✅ Certificat créé avec succès:", result.rows[0]);
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur dans Certificat.create:", error);
      throw error;
    }
  }
  static async findById(id) {
    try {
      const query = `
      SELECT 
        c.*,
        a.nom as apprenti_nom, 
        a.prenom as apprenti_prenom,
        a.date_naissance,
        a.email,
        a.telephone,
        a.adresse,
        f.metier as formation_metier,
        f.type_formation,
        f.date_debut,
        f.date_fin,
        CONCAT(EXTRACT(MONTH FROM AGE(f.date_fin, f.date_debut)) + 1, ' mois') as duree_formation,
        
        COALESCE((
          SELECT AVG(n2.note_theorique) 
          FROM note n2 
          WHERE n2.id_apprenti = c.id_apprenti 
          AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
        ), 0) as moyenne_theorique,
        
        COALESCE((
          SELECT np2.note_pratique 
          FROM notepratique np2 
          WHERE np2.id_apprenti = c.id_apprenti 
          AND np2.id_formation = c.id_formation
          LIMIT 1
        ), 0) as moyenne_pratique
        
      FROM certificat c
      LEFT JOIN apprenti a ON c.id_apprenti = a.id_apprenti
      LEFT JOIN formation f ON c.id_formation = f.id_formation
      WHERE c.id_certificat = $1
    `;

      const result = await pool.query(query, [id]);

      if (result.rows[0]) {
        const certificat = result.rows[0];

        // ✅ CORRECTION : Fonction de calcul unifiée
        const calculerMoyenneGenerale = (
          moyenneTheorique,
          moyennePratique,
          typeFormation
        ) => {
          const typesFormationsDuales = [
            "Formation duale",
            "duale",
            "DUALE",
            "Duale",
            "formation dual",
            "dual",
            "professionnel_dual",
            "PROFESSIONNEL_DUAL",
            "Professionnel Dual",
            "professionnel dual",
          ];
          const isFormationDuale =
            typesFormationsDuales.includes(typeFormation);

          if (isFormationDuale && moyennePratique > 0) {
            return (moyenneTheorique + moyennePratique) / 2;
          } else {
            return moyenneTheorique;
          }
        };

        const moyenneTheorique = parseFloat(certificat.moyenne_theorique) || 0;
        const moyennePratique = parseFloat(certificat.moyenne_pratique) || 0;

        // CALCUL CÔTÉ JAVASCRIPT - CORRIGÉ
        certificat.moyenne_generale = calculerMoyenneGenerale(
          moyenneTheorique,
          moyennePratique,
          certificat.type_formation
        );

        // Calcul de la mention
        const moyenne = certificat.moyenne_generale;
        if (moyenne >= 16) {
          certificat.mention = "Très Bien";
        } else if (moyenne >= 14) {
          certificat.mention = "Bien";
        } else if (moyenne >= 12) {
          certificat.mention = "Assez Bien";
        } else if (moyenne >= 10) {
          certificat.mention = "Passable";
        } else {
          certificat.mention = "Non admis";
        }

        console.log("✅ CERTIFICAT TROUVÉ:");
        console.log(
          `  - Apprenti: ${certificat.apprenti_prenom} ${certificat.apprenti_nom}`
        );
        console.log(
          `  - Formation: ${certificat.formation_metier} (${certificat.type_formation})`
        );
        console.log(
          `  - Théorique: ${moyenneTheorique}, Pratique: ${moyennePratique}`
        );
        console.log(`  - Moyenne générale: ${certificat.moyenne_generale}`);
        console.log(`  - Mention: ${certificat.mention}`);

        return certificat;
      }
      return null;
    } catch (error) {
      console.error("❌ Erreur dans Certificat.findById:", error);
      throw error;
    }
  }

  static async update(id, updates) {
    try {
      const fields = Object.keys(updates);
      if (fields.length === 0) {
        throw new Error("Aucun champ à mettre à jour");
      }

      const values = Object.values(updates);
      const setClause = fields
        .map((field, index) => `${field} = $${index + 1}`)
        .join(", ");

      const query = `
        UPDATE certificat 
        SET ${setClause} 
        WHERE id_certificat = $${fields.length + 1} 
        RETURNING *
      `;

      console.log("📤 Requête UPDATE:", query);
      console.log("📦 Valeurs:", [...values, id]);

      const result = await pool.query(query, [...values, id]);
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur dans Certificat.update:", error);
      throw error;
    }
  }

  static async delete(id) {
    try {
      const query = `
        DELETE FROM certificat 
        WHERE id_certificat = $1 
        RETURNING id_certificat
      `;
      const result = await pool.query(query, [id]);
      return result.rows[0];
    } catch (error) {
      console.error("❌ Erreur dans Certificat.delete:", error);
      throw error;
    }
  }

  // === QUERIES SPÉCIFIQUES ===

  static async search(searchTerm) {
    try {
      const term = `%${searchTerm}%`;
      const query = `
        SELECT 
          c.*,
          a.nom as apprenti_nom, 
          a.prenom as apprenti_prenom,
          f.metier as formation_metier,
          CONCAT(EXTRACT(MONTH FROM AGE(f.date_fin, f.date_debut)) + 1, ' mois') as duree_formation,
          CASE 
            WHEN (COALESCE(n.moyenne, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 16 THEN 'Très Bien'
            WHEN (COALESCE(n.moyenne, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 14 THEN 'Bien'
            WHEN (COALESCE(n.moyenne, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 12 THEN 'Assez Bien'
            WHEN (COALESCE(n.moyenne, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 10 THEN 'Passable'
            ELSE 'Non admis'
          END as mention
        FROM certificat c
        LEFT JOIN apprenti a ON c.id_apprenti = a.id_apprenti
        LEFT JOIN formation f ON c.id_formation = f.id_formation
        LEFT JOIN note n ON c.id_note = n.id_note
        LEFT JOIN notepratique np ON c.id_note_pratique = np.id_note_pratique
        WHERE a.nom ILIKE $1 OR a.prenom ILIKE $1 OR f.metier ILIKE $1 OR c.numero_certificat ILIKE $1
        ORDER BY c.date_delivrance DESC
      `;

      const result = await pool.query(query, [term]);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur dans Certificat.search:", error);
      throw error;
    }
  }

  static async findByApprenti(id_apprenti) {
    try {
      const query = `
        SELECT 
          c.*,
          f.metier as formation_metier,
          f.type_formation,
          f.date_debut,
          f.date_fin,
          CONCAT(EXTRACT(MONTH FROM AGE(f.date_fin, f.date_debut)) + 1, ' mois') as duree_formation,
          COALESCE(n.moyenne, 0) as moyenne_theorique,
          COALESCE(np.note_pratique, 0) as moyenne_pratique
        FROM certificat c
        LEFT JOIN formation f ON c.id_formation = f.id_formation
        LEFT JOIN note n ON c.id_note = n.id_note
        LEFT JOIN notepratique np ON c.id_note_pratique = np.id_note_pratique
        WHERE c.id_apprenti = $1
        ORDER BY c.date_delivrance DESC
      `;
      const result = await pool.query(query, [id_apprenti]);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur dans Certificat.findByApprenti:", error);
      throw error;
    }
  }

  static async findByFormation(id_formation) {
    try {
      const query = `
        SELECT 
          c.*,
          a.nom as apprenti_nom, 
          a.prenom as apprenti_prenom,
          COALESCE(n.moyenne, 0) as moyenne_theorique,
          COALESCE(np.note_pratique, 0) as moyenne_pratique,
          CASE 
            WHEN (COALESCE(n.moyenne, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 16 THEN 'Très Bien'
            WHEN (COALESCE(n.moyenne, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 14 THEN 'Bien'
            WHEN (COALESCE(n.moyenne, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 12 THEN 'Assez Bien'
            WHEN (COALESCE(n.moyenne, 0) + COALESCE(np.note_pratique, 0)) / 2 >= 10 THEN 'Passable'
            ELSE 'Non admis'
          END as mention
        FROM certificat c
        LEFT JOIN apprenti a ON c.id_apprenti = a.id_apprenti
        LEFT JOIN note n ON c.id_note = n.id_note
        LEFT JOIN notepratique np ON c.id_note_pratique = np.id_note_pratique
        WHERE c.id_formation = $1
        ORDER BY c.date_delivrance DESC
      `;
      const result = await pool.query(query, [id_formation]);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur dans Certificat.findByFormation:", error);
      throw error;
    }
  }

  static async findByDate(date) {
    try {
      const query = `
        SELECT 
          c.*,
          a.nom as apprenti_nom, 
          a.prenom as apprenti_prenom,
          f.metier as formation_metier,
          COALESCE(n.moyenne, 0) as moyenne_theorique,
          COALESCE(np.note_pratique, 0) as moyenne_pratique
        FROM certificat c
        LEFT JOIN apprenti a ON c.id_apprenti = a.id_apprenti
        LEFT JOIN formation f ON c.id_formation = f.id_formation
        LEFT JOIN note n ON c.id_note = n.id_note
        LEFT JOIN notepratique np ON c.id_note_pratique = np.id_note_pratique
        WHERE c.date_delivrance = $1
        ORDER BY c.numero_certificat
      `;
      const result = await pool.query(query, [date]);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur dans Certificat.findByDate:", error);
      throw error;
    }
  }

  // === GÉNÉRATION PDF ===
  static async genererPDFCertificat(id_certificat) {
    try {
      const certificat = await this.findById(id_certificat);
      if (!certificat) throw new Error("Certificat non trouvé");

      switch (certificat.type_formation?.toLowerCase()) {
        case "professionnel_dual":
        case "duale":
          return await this.genererPDFCertificatDual(id_certificat);

        case "modulaire":
          return await this.genererPDFCertificatModulaire(id_certificat);

        case "thematique":
          return await this.genererPDFCertificatThematique(id_certificat);

        default:
          throw new Error(
            `Type de formation non supporté: ${certificat.type_formation}`
          );
      }
    } catch (error) {
      console.error("❌ Erreur dispatch PDF:", error);
      throw error;
    }
  }
  // === GÉNÉRATION PDF PROFESSIONNELLE DUALLE===
  static async genererPDFCertificatDual(id_certificat) {
    try {
      return new Promise(async (resolve, reject) => {
        try {
          const doc = new PDFDocument({
            size: "A4",
            layout: "landscape",
            margins: { top: 50, bottom: 50, left: 50, right: 50 },
          });
          const buffers = [];

          doc.on("data", buffers.push.bind(buffers));
          doc.on("end", () => {
            const pdfData = Buffer.concat(buffers);
            resolve(pdfData);
          });
          doc.on("error", reject);

          // Récupérer le certificat
          const certificat = await this.findById(id_certificat);
          if (!certificat) {
            throw new Error("Certificat non trouvé");
          }

          // === STYLES POUR LE PDF ===
          const styles = {
            textLeft: { align: "left" },
            textCenter: { align: "center" },
            textRight: { align: "right" },
            primaryColor: "#2c5aa0",
            secondaryColor: "#666666",
            accentColor: "#cc0000",
            borderColor: "#2c5aa0",
            whiteText: "#FFFFFF",
            titleFont: "Helvetica-Bold",
            bodyFont: "Helvetica",
            italicFont: "Helvetica-Oblique",
            titleSize: 20,
            subtitleSize: 14,
            headerSize: 12,
            bodySize: 10,
            smallSize: 11,
            tinySize: 7,
          };
          // ===== BORDURE DOUBLE PLEINE PAGE =====
          const pageWidth = doc.page.width; // ~842
          const pageHeight = doc.page.height; // ~595

          // 1ère couche (externe) : MARRON NOIR, gras
          doc
            .rect(15, 15, pageWidth - 30, pageHeight - 30)
            .lineWidth(4) // très gras
            .strokeColor("#3b2a1a") // marron très foncé
            .stroke();

          // 2ème couche (milieu) : NOIR, simple
          doc
            .rect(20, 20, pageWidth - 40, pageHeight - 40)
            .lineWidth(1) // fin
            .strokeColor("#000000") // noir
            .stroke();

          // 3ème couche (interne) : BLEU, gras
          doc
            .rect(25, 25, pageWidth - 50, pageHeight - 50)
            .lineWidth(3) // gras
            .strokeColor("#001aff") // bleu (même que styles.primaryColor)
            .stroke();

          // ===== EN-TÊTE HAUT EN 3 COLONNES =====
          const yTop = 55;

          // Colonne 1 : N°
          const numeroComplet = certificat.numero_certificat
            ? `${certificat.numero_certificat}`
            : `XXX`;

          doc
            .fontSize(styles.tinySize)
            .font(styles.bodyFont)
            .fillColor(styles.secondaryColor)
            .text(
              `Enregiistré sous N°: ${numeroComplet} / DRETFP/ HM / SEA`,
              50,
              yTop,
              {
                width: 280,
                align: "left",
              }
            );

          doc
            .fontSize(styles.tinySize - 1)
            .text(
              "du ..........................................",
              50,
              yTop + 10,
              {
                width: 280,
                align: "left",
              }
            );

          // Colonne 2 : bloc central centré
          const centerX = 300;
          const centerWidth = 260;
          doc.registerFont("Algerian", "./assets/ALGER.TTF");
          doc.registerFont("Kuns", "./assets/LATINWD.TTF");
          doc.registerFont("Bauh", "./assets/ENGR.TTF");
          doc
            .fontSize(11)
            .font(styles.titleFont)
            .fillColor("#000000")
            .text("REPOBLIKAN'I MADAGASIKARA", centerX, yTop + 5, {
              width: centerWidth,
              align: "center",
            });

          const deviseY = yTop + 19;
          doc
            .fontSize(9)
            .font(styles.bodyFont)
            .text("Fitiavana – Tanindrazana – Fandrosoana", centerX, deviseY, {
              width: centerWidth,
              align: "center",
            });

          // Colonne 3 : logo
          const logoWidth = 60;
          const logoHeight = 45;
          const logoX = 720;
          const logoY = yTop - 12;

          try {
            doc.image("./assets/CCIHM.jpeg", logoX, logoY, {
              width: logoWidth,
              height: logoHeight,
            });
          } catch (error) {
            console.log("⚠️ Logo non disponible:", error.message);
            doc
              .rect(logoX, logoY, logoWidth, logoHeight)
              .fillColor(styles.accentColor)
              .fill();
            doc
              .fontSize(7)
              .fillColor("#FFFFFF")
              .text("LOGO", logoX + 8, logoY + 15);
          }

          // ===== CENTRE DE FORMATION =====
          let yPosition = 110;

          // Ligne en gras
          doc
            .fontSize(12)
            .font("Bauh")
            .fillColor("#000000")
            .text("CENTRE DE FORMATION PROFESSIONNELLE DUALE", 50, yPosition, {
              width: 715,
              align: "center",
            });

          // Ligne normale
          yPosition += 14;
          doc
            .fontSize(12)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text(
              "Chambre de Commerce et d'Industrie Route de la Gare FCE Ankazondrano",
              50,
              yPosition,
              { width: 715, align: "center" }
            );

          // ===== TITRE CERTIFICAT =====
          yPosition += 35;
          doc
            .fontSize(16)
            .font("Kuns")
            .fillColor("#000000")
            .text("CERTIFICAT DE FIN DE FORMATION", 50, yPosition, {
              width: 715,
              align: "center",
            });

          yPosition += 50;
          // ===== VU LES ARRETES =====
          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text(
              "Le Directeur du Centre de Formation Professionnelle Duale",
              70,
              yPosition,
              { width: 635, align: "left" }
            );

          yPosition += 25;
          doc.text(
            "- Vu l'ARRETE N° 27.880/2010/PM/SEETFP du 15 Juin 2010 portant ouverture d'un Etablissement de Formation Professionnelle et Technique Privé dénommé « Centre de Formation Professionnelle Duale à la Chambre de Commerce et d'Industrie de Fianarantsoa CCI FIA » ;",
            100,
            yPosition,
            { width: 660, align: "left" }
          );

          yPosition += 45;
          doc.text(
            "- Vu l'ARRETE N° 27.879/2010/PM/SEETFP du 15 Juin 2010 portant agrément de filière au « Centre de Formation Professionnelle Duale à la Chambre de Commerce et d'Industrie de Fianarantsoa CCI FIA » ;",
            100,
            yPosition,
            { width: 660, align: "left" }
          );

          yPosition += 35;
          doc.text(
            "- Vu les procès verbaux signés par les membres de jury d'examen en date du " +
              (certificat.date_delivrance
                ? new Date(certificat.date_delivrance).toLocaleDateString(
                    "fr-FR"
                  )
                : new Date().toLocaleDateString("fr-FR")),
            100,
            yPosition,
            { width: 660, align: "left" }
          );

          yPosition += 30;

          // ===== PHRASE CERTIFIE QUE =====
          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text(
              "Certifie que l'impétrant(e) a rempli les conditions réglementaires exigées et a subi avec succès les épreuves théoriques et pratiques en vue de l'obtention du CERTIFICAT DE FIN DE FORMATION",
              70,
              yPosition,
              { width: 650, align: "left" }
            );

          yPosition += 40;
          doc
            .save()
            .fontSize(180)
            .font("Helvetica-Bold")
            .fillColor("#D0D0D0")
            .opacity(0.08)
            .text("F P D", pageWidth / 3, pageHeight / 1.8)
            .opacity(1)
            .restore();

          // ===== SPÉCIALITÉ + MENTION =====

          doc
            .fontSize(12)
            .font(styles.titleFont) // libellé
            .fillColor("#000000")
            .text("Spécialité : ", 70, yPosition);

          // valeur SPECIALITE en Algerian + MAJUSCULES
          doc
            .fontSize(12)
            .font("Bauh")
            .text(
              (
                certificat.formation_metier || "GESTION FINANCIERE ET"
              ).toUpperCase(),
              150,
              yPosition
            );

          doc
            .fontSize(11)
            .font(styles.titleFont)
            .text("Mention : ", 500, yPosition);

          // valeur MENTION en Algerian + MAJUSCULES
          if (certificat.mention && certificat.mention !== "Non admis") {
            doc
              .fontSize(11)
              .font("Bauh")
              .text(
                (certificat.mention || "BIEN").toUpperCase(),
                570,
                yPosition
              );
          }

          yPosition += 35;

          // ===== DÉLIVRÉ À + NOM (NOM MAJUSCULES + Prénom minuscules) =====
          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text("Délivré à ", 70, yPosition);

          // NOM en MAJUSCULES (gras)
          const nom = (certificat.apprenti_nom || "").toUpperCase();
          doc
            .fontSize(11)
            .font("Kuns") // Helvetica-Bold
            .text(nom, 120, yPosition);

          // Prénom en MINUSCULES (normal)
          const prenom = (certificat.apprenti_prenom || "").toLowerCase();
          if (prenom) {
            const nomWidth = doc.widthOfString(nom, styles.titleFont, 14);
            doc
              .fontSize(11)
              .font("Kuns") // Helvetica normal
              .text(` ${prenom}`, 120 + nomWidth, yPosition);
          }

          yPosition += 22;
          const dateNaissance = certificat.date_naissance
            ? new Date(certificat.date_naissance).toLocaleDateString("fr-FR")
            : "Non spécifié";

          const email = certificat.email || "";

          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .text(`Née le ${dateNaissance}   Email : ${email}`, 70, yPosition);

          // ===== SIGNATURES =====
          const signatureY = 460;

          doc
            .fontSize(styles.tinySize)
            .fillColor(styles.secondaryColor)
            .text(
              "Fait à Fianarantsoa, le " +
                (certificat.date_delivrance
                  ? new Date(certificat.date_delivrance).toLocaleDateString(
                      "fr-FR"
                    )
                  : new Date().toLocaleDateString("fr-FR")),
              50,
              signatureY,
              { width: 715, align: "center" }
            );

          const sigY = signatureY + 35;

          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text("L'Impétrant(e)", 120, sigY, { width: 150, align: "center" });

          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text("Le Directeur du Centre", 480, sigY, {
              width: 150,
              align: "center",
            });

          // ===== TEXTE SOUS LES SIGNATURES =====
          const formationY = sigY + 16;
          doc
            .fontSize(18)
            .font("Kuns")
            .fillColor("#EEEEEE")
            .text("FORMATION PROFESSIONNELLE DUALE", 50, formationY, {
              width: 715,
              align: "center",
            });

          doc.end();
        } catch (error) {
          reject(error);
        }
      });
    } catch (error) {
      console.error("❌ Erreur dans Certificat.genererPDFCertificat:", error);
      throw error;
    }
  }
  // === GÉNÉRATION PDF MODULAIRE===
  static async genererPDFCertificatModulaire(id_certificat) {
    try {
      return new Promise(async (resolve, reject) => {
        try {
          const doc = new PDFDocument({
            size: "A4",
            layout: "landscape",
            margins: { top: 50, bottom: 50, left: 50, right: 50 },
          });
          const buffers = [];

          doc.on("data", buffers.push.bind(buffers));
          doc.on("end", () => {
            const pdfData = Buffer.concat(buffers);
            resolve(pdfData);
          });
          doc.on("error", reject);

          // Récupérer le certificat
          const certificat = await this.findById(id_certificat);
          if (!certificat) {
            throw new Error("Certificat non trouvé");
          }

          // === STYLES POUR LE PDF ===
          const styles = {
            textLeft: { align: "left" },
            textCenter: { align: "center" },
            textRight: { align: "right" },
            primaryColor: "#2c5aa0",
            secondaryColor: "#666666",
            accentColor: "#cc0000",
            borderColor: "#2c5aa0",
            whiteText: "#FFFFFF",
            titleFont: "Helvetica-Bold",
            bodyFont: "Helvetica",
            italicFont: "Helvetica-Oblique",
            titleSize: 20,
            subtitleSize: 14,
            headerSize: 12,
            bodySize: 10,
            smallSize: 11,
            tinySize: 7,
          };
          // ===== BORDURE DOUBLE PLEINE PAGE =====
          const pageWidth = doc.page.width; // ~842
          const pageHeight = doc.page.height; // ~595

          // 1ère couche (externe) : MARRON NOIR, gras
          doc
            .rect(15, 15, pageWidth - 30, pageHeight - 30)
            .lineWidth(4) // très gras
            .strokeColor("#3b2a1a") // marron très foncé
            .stroke();

          // 2ème couche (milieu) : NOIR, simple
          doc
            .rect(20, 20, pageWidth - 40, pageHeight - 40)
            .lineWidth(1) // fin
            .strokeColor("#000000") // noir
            .stroke();

          // 3ème couche (interne) : BLEU, gras
          doc
            .rect(25, 25, pageWidth - 50, pageHeight - 50)
            .lineWidth(3) // gras
            .strokeColor("#001aff") // bleu (même que styles.primaryColor)
            .stroke();

          // ===== EN-TÊTE HAUT EN 3 COLONNES =====
          const yTop = 55;

          // Colonne 1 : N°
          const numeroComplet = certificat.numero_certificat
            ? `${certificat.numero_certificat}`
            : `XXX`;

          doc
            .fontSize(styles.tinySize)
            .font(styles.bodyFont)
            .fillColor(styles.secondaryColor)
            .text(
              `Enregiistré sous N°: ${numeroComplet} / DRETFP/ HM / SEA`,
              50,
              yTop,
              {
                width: 280,
                align: "left",
              }
            );

          doc
            .fontSize(styles.tinySize - 1)
            .text(
              "du ..........................................",
              50,
              yTop + 10,
              {
                width: 280,
                align: "left",
              }
            );

          // Colonne 2 : bloc central centré
          const centerX = 300;
          const centerWidth = 260;
          doc.registerFont("Algerian", "./assets/ALGER.TTF");
          doc.registerFont("Kuns", "./assets/LATINWD.TTF");
          doc.registerFont("Bauh", "./assets/ENGR.TTF");
          doc
            .fontSize(11)
            .font(styles.titleFont)
            .fillColor("#000000")
            .text("REPOBLIKAN'I MADAGASIKARA", centerX, yTop + 5, {
              width: centerWidth,
              align: "center",
            });

          const deviseY = yTop + 19;
          doc
            .fontSize(9)
            .font(styles.bodyFont)
            .text("Fitiavana – Tanindrazana – Fandrosoana", centerX, deviseY, {
              width: centerWidth,
              align: "center",
            });

          // Colonne 3 : logo
          const logoWidth = 60;
          const logoHeight = 45;
          const logoX = 720;
          const logoY = yTop - 12;

          try {
            doc.image("./assets/CCIHM.jpeg", logoX, logoY, {
              width: logoWidth,
              height: logoHeight,
            });
          } catch (error) {
            console.log("⚠️ Logo non disponible:", error.message);
            doc
              .rect(logoX, logoY, logoWidth, logoHeight)
              .fillColor(styles.accentColor)
              .fill();
            doc
              .fontSize(7)
              .fillColor("#FFFFFF")
              .text("LOGO", logoX + 8, logoY + 15);
          }

          // ===== CENTRE DE FORMATION =====
          let yPosition = 110;

          // Ligne en gras
          doc
            .fontSize(12)
            .font("Bauh")
            .fillColor("#000000")
            .text(
              "CENTRE DE FORMATION PROFESSIONNELLE MODULAIRE",
              50,
              yPosition,
              {
                width: 715,
                align: "center",
              }
            );

          // Ligne normale
          yPosition += 14;
          doc
            .fontSize(12)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text(
              "Chambre de Commerce et d'Industrie Route de la Gare FCE Ankazondrano",
              50,
              yPosition,
              { width: 715, align: "center" }
            );

          // ===== TITRE CERTIFICAT =====
          yPosition += 35;
          doc
            .fontSize(16)
            .font("Kuns")
            .fillColor("#000000")
            .text("CERTIFICAT DE FIN DE FORMATION", 50, yPosition, {
              width: 715,
              align: "center",
            });

          yPosition += 50;
          // ===== VU LES ARRETES =====
          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text(
              "Le Directeur du Centre de Formation Professionnelle Modulaire",
              70,
              yPosition,
              { width: 635, align: "left" }
            );

          yPosition += 25;
          doc.text(
            "- Vu l'ARRETE N° 27.880/2010/PM/SEETFP du 15 Juin 2010 portant ouverture d'un Etablissement de Formation Professionnelle et Technique Privé dénommé « Centre de Formation Professionnelle Modulaire à la Chambre de Commerce et d'Industrie de Fianarantsoa CCI FIA » ;",
            100,
            yPosition,
            { width: 660, align: "left" }
          );

          yPosition += 45;
          doc.text(
            "- Vu l'ARRETE N° 27.879/2010/PM/SEETFP du 15 Juin 2010 portant agrément de filière au « Centre de Formation Professionnelle Modulaire à la Chambre de Commerce et d'Industrie de Fianarantsoa CCI FIA » ;",
            100,
            yPosition,
            { width: 660, align: "left" }
          );

          yPosition += 35;
          doc.text(
            "- Vu les procès verbaux signés par les membres de jury d'examen en date du" +
              (certificat.date_delivrance
                ? new Date(certificat.date_delivrance).toLocaleDateString(
                    "fr-FR"
                  )
                : new Date().toLocaleDateString("fr-FR")),
            100,
            yPosition,
            { width: 660, align: "left" }
          );

          yPosition += 30;

          // ===== PHRASE CERTIFIE QUE =====
          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text(
              "Certifie que l'impétrant(e) a rempli les conditions réglementaires exigées et a subi avec succès le suivi avec succès le module en vue de l'obtention du CERTIFICAT DE FIN DE FORMATION",
              70,
              yPosition,
              { width: 650, align: "left" }
            );

          yPosition += 40;
          doc
            .save()
            .fontSize(180)
            .font("Helvetica-Bold")
            .fillColor("#D0D0D0")
            .opacity(0.08)
            .text("F P M", pageWidth / 3, pageHeight / 1.8)
            .opacity(1)
            .restore();

          // ===== SPÉCIALITÉ + MENTION =====

          doc
            .fontSize(12)
            .font(styles.titleFont) // libellé
            .fillColor("#000000")
            .text("Spécialité : ", 70, yPosition);

          // valeur SPECIALITE en Algerian + MAJUSCULES
          doc
            .fontSize(12)
            .font("Bauh")
            .text(
              (
                certificat.formation_metier || "GESTION FINANCIERE ET"
              ).toUpperCase(),
              150,
              yPosition
            );

          doc
            .fontSize(11)
            .font(styles.titleFont)
            .text("Mention : ", 500, yPosition);

          // valeur MENTION en Algerian + MAJUSCULES
          if (certificat.mention && certificat.mention !== "Non admis") {
            doc
              .fontSize(11)
              .font("Bauh")
              .text(
                (certificat.mention || "BIEN").toUpperCase(),
                570,
                yPosition
              );
          }

          yPosition += 35;

          // ===== DÉLIVRÉ À + NOM (NOM MAJUSCULES + Prénom minuscules) =====
          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text("Délivré à ", 70, yPosition);

          // NOM en MAJUSCULES (gras)
          const nom = (certificat.apprenti_nom || "").toUpperCase();
          doc
            .fontSize(11)
            .font("Kuns") // Helvetica-Bold
            .text(nom, 120, yPosition);

          // Prénom en MINUSCULES (normal)
          const prenom = (certificat.apprenti_prenom || "").toLowerCase();
          if (prenom) {
            const nomWidth = doc.widthOfString(nom, styles.titleFont, 14);
            doc
              .fontSize(11)
              .font("Kuns") // Helvetica normal
              .text(` ${prenom}`, 120 + nomWidth, yPosition);
          }

          yPosition += 22;
          const dateNaissance = certificat.date_naissance
            ? new Date(certificat.date_naissance).toLocaleDateString("fr-FR")
            : "Non spécifié";

          const email = certificat.email || "";

          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .text(`Née le ${dateNaissance}   Email : ${email}`, 70, yPosition);

          // ===== SIGNATURES =====
          const signatureY = 460;

          doc
            .fontSize(styles.tinySize)
            .fillColor(styles.secondaryColor)
            .text(
              "Fait à Fianarantsoa, le " +
                (certificat.date_delivrance
                  ? new Date(certificat.date_delivrance).toLocaleDateString(
                      "fr-FR"
                    )
                  : new Date().toLocaleDateString("fr-FR")),
              50,
              signatureY,
              { width: 715, align: "center" }
            );

          const sigY = signatureY + 35;

          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text("L'Impétrant(e)", 120, sigY, { width: 150, align: "center" });

          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text("Le Directeur du Centre", 480, sigY, {
              width: 150,
              align: "center",
            });

          // ===== TEXTE SOUS LES SIGNATURES =====
          const formationY = sigY + 16;
          doc
            .fontSize(14)
            .font("Kuns")
            .fillColor("#EEEEEE")
            .text("FORMATION PROFESSIONNELLE MODULAIRE", 50, formationY, {
              width: 715,
              align: "center",
            });

          doc.end();
        } catch (error) {
          reject(error);
        }
      });
    } catch (error) {
      console.error("❌ Erreur dans Certificat.genererPDFCertificat:", error);
      throw error;
    }
  }
  // === GÉNÉRATION PDF THEMATIQUE===
  static async genererPDFCertificatThematique(id_certificat) {
    try {
      return new Promise(async (resolve, reject) => {
        try {
          const doc = new PDFDocument({
            size: "A4",
            layout: "landscape",
            margins: { top: 50, bottom: 50, left: 50, right: 50 },
          });
          const buffers = [];

          doc.on("data", buffers.push.bind(buffers));
          doc.on("end", () => {
            const pdfData = Buffer.concat(buffers);
            resolve(pdfData);
          });
          doc.on("error", reject);

          // Récupérer le certificat
          const certificat = await this.findById(id_certificat);
          if (!certificat) {
            throw new Error("Certificat non trouvé");
          }

          // === STYLES POUR LE PDF ===
          const styles = {
            textLeft: { align: "left" },
            textCenter: { align: "center" },
            textRight: { align: "right" },
            primaryColor: "#2c5aa0",
            secondaryColor: "#666666",
            accentColor: "#cc0000",
            borderColor: "#2c5aa0",
            whiteText: "#FFFFFF",
            titleFont: "Helvetica-Bold",
            bodyFont: "Helvetica",
            italicFont: "Helvetica-Oblique",
            titleSize: 20,
            subtitleSize: 14,
            headerSize: 12,
            bodySize: 10,
            smallSize: 11,
            tinySize: 7,
          };
          // ===== BORDURE DOUBLE PLEINE PAGE =====
          const pageWidth = doc.page.width; // ~842
          const pageHeight = doc.page.height; // ~595

          // 1ère couche (externe) : MARRON NOIR, gras
          doc
            .rect(15, 15, pageWidth - 30, pageHeight - 30)
            .lineWidth(4) // très gras
            .strokeColor("#3b2a1a") // marron très foncé
            .stroke();

          // 2ème couche (milieu) : NOIR, simple
          doc
            .rect(20, 20, pageWidth - 40, pageHeight - 40)
            .lineWidth(1) // fin
            .strokeColor("#000000") // noir
            .stroke();

          // 3ème couche (interne) : BLEU, gras
          doc
            .rect(25, 25, pageWidth - 50, pageHeight - 50)
            .lineWidth(3) // gras
            .strokeColor("#001aff") // bleu (même que styles.primaryColor)
            .stroke();

          // ===== EN-TÊTE HAUT EN 3 COLONNES =====
          const yTop = 55;

          // Colonne 1 : N°
          const numeroComplet = certificat.numero_certificat
            ? `${certificat.numero_certificat}`
            : `XXX`;

          doc
            .fontSize(styles.tinySize)
            .font(styles.bodyFont)
            .fillColor(styles.secondaryColor)
            .text(
              `Enregiistré sous N°: ${numeroComplet} / DRETFP/ HM / SEA`,
              50,
              yTop,
              {
                width: 280,
                align: "left",
              }
            );

          doc
            .fontSize(styles.tinySize - 1)
            .text(
              "du ..........................................",
              50,
              yTop + 10,
              {
                width: 280,
                align: "left",
              }
            );

          // Colonne 2 : bloc central centré
          const centerX = 300;
          const centerWidth = 260;
          doc.registerFont("Algerian", "./assets/ALGER.TTF");
          doc.registerFont("Kuns", "./assets/LATINWD.TTF");
          doc.registerFont("Bauh", "./assets/ENGR.TTF");
          doc
            .fontSize(11)
            .font(styles.titleFont)
            .fillColor("#000000")
            .text("REPOBLIKAN'I MADAGASIKARA", centerX, yTop + 5, {
              width: centerWidth,
              align: "center",
            });

          const deviseY = yTop + 19;
          doc
            .fontSize(9)
            .font(styles.bodyFont)
            .text("Fitiavana – Tanindrazana – Fandrosoana", centerX, deviseY, {
              width: centerWidth,
              align: "center",
            });

          // Colonne 3 : logo
          const logoWidth = 60;
          const logoHeight = 45;
          const logoX = 720;
          const logoY = yTop - 12;

          try {
            doc.image("./assets/CCIHM.jpeg", logoX, logoY, {
              width: logoWidth,
              height: logoHeight,
            });
          } catch (error) {
            console.log("⚠️ Logo non disponible:", error.message);
            doc
              .rect(logoX, logoY, logoWidth, logoHeight)
              .fillColor(styles.accentColor)
              .fill();
            doc
              .fontSize(7)
              .fillColor("#FFFFFF")
              .text("LOGO", logoX + 8, logoY + 15);
          }

          // ===== CENTRE DE FORMATION =====
          let yPosition = 110;

          // Ligne en gras
          doc
            .fontSize(12)
            .font("Bauh")
            .fillColor("#000000")
            .text("CENTRE DE FORMATION THEMATIQUE", 50, yPosition, {
              width: 715,
              align: "center",
            });

          // Ligne normale
          yPosition += 14;
          doc
            .fontSize(12)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text(
              "Chambre de Commerce et d'Industrie Route de la Gare FCE Ankazondrano",
              50,
              yPosition,
              { width: 715, align: "center" }
            );

          // ===== TITRE CERTIFICAT =====
          yPosition += 35;
          doc
            .fontSize(16)
            .font("Kuns")
            .fillColor("#000000")
            .text("CERTIFICAT DE FIN DE FORMATION", 50, yPosition, {
              width: 715,
              align: "center",
            });

          yPosition += 50;
          // ===== VU LES ARRETES =====
          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text(
              "Le Directeur du Centre de Formation Professionnelle Thematique",
              70,
              yPosition,
              { width: 635, align: "left" }
            );

          yPosition += 25;
          doc.text(
            "- Vu l'ARRETE N° 27.880/2010/PM/SEETFP du 15 Juin 2010 portant ouverture d'un Etablissement de Formation et Technique Privé dénommé « Centre de Formation thematiqueà la Chambre de Commerce et d'Industrie de Fianarantsoa CCI FIA » ;",
            100,
            yPosition,
            { width: 660, align: "left" }
          );

          yPosition += 45;
          doc.text(
            "- Vu l'ARRETE N° 27.879/2010/PM/SEETFP du 15 Juin 2010 portant agrément de filière au « Centre de Formation Thematique à la Chambre de Commerce et d'Industrie de Fianarantsoa CCI FIA » ;",
            100,
            yPosition,
            { width: 660, align: "left" }
          );

          yPosition += 35;
          doc.text(
            "- Vu les procès verbaux signés par les membres de jury d'examen en date du " +
              (certificat.date_delivrance
                ? new Date(certificat.date_delivrance).toLocaleDateString(
                    "fr-FR"
                  )
                : new Date().toLocaleDateString("fr-FR")),
            100,
            yPosition,
            { width: 660, align: "left" }
          );

          yPosition += 30;

          // ===== PHRASE CERTIFIE QUE =====
          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text(
              "Certifie que l'impétrant(e) a rempli les conditions réglementaires exigées et a subi avec succès l'acquisition des compétences thématiques en vue de l'obtention du CERTIFICAT DE FIN DE FORMATION",
              70,
              yPosition,
              { width: 650, align: "left" }
            );

          yPosition += 40;
          doc
            .save()
            .fontSize(180)
            .font("Helvetica-Bold")
            .fillColor("#D0D0D0")
            .opacity(0.08)
            .text("F T", pageWidth / 3, pageHeight / 1.8)
            .opacity(1)
            .restore();

          // ===== SPÉCIALITÉ + MENTION =====

          doc
            .fontSize(12)
            .font(styles.titleFont) // libellé
            .fillColor("#000000")
            .text("Spécialité : ", 70, yPosition);

          // valeur SPECIALITE en Algerian + MAJUSCULES
          doc
            .fontSize(12)
            .font("Bauh")
            .text(
              (
                certificat.formation_metier || "GESTION FINANCIERE ET"
              ).toUpperCase(),
              150,
              yPosition
            );

          doc
            .fontSize(11)
            .font(styles.titleFont)
            .text("Mention : ", 500, yPosition);

          // valeur MENTION en Algerian + MAJUSCULES
          if (certificat.mention && certificat.mention !== "Non admis") {
            doc
              .fontSize(11)
              .font("Bauh")
              .text(
                (certificat.mention || "BIEN").toUpperCase(),
                570,
                yPosition
              );
          }

          yPosition += 35;

          // ===== DÉLIVRÉ À + NOM (NOM MAJUSCULES + Prénom minuscules) =====
          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text("Délivré à ", 70, yPosition);

          // NOM en MAJUSCULES (gras)
          const nom = (certificat.apprenti_nom || "").toUpperCase();
          doc
            .fontSize(11)
            .font("Kuns") // Helvetica-Bold
            .text(nom, 120, yPosition);

          // Prénom en MINUSCULES (normal)
          const prenom = (certificat.apprenti_prenom || "").toLowerCase();
          if (prenom) {
            const nomWidth = doc.widthOfString(nom, styles.titleFont, 14);
            doc
              .fontSize(11)
              .font("Kuns") // Helvetica normal
              .text(` ${prenom}`, 120 + nomWidth, yPosition);
          }

          yPosition += 22;
          const dateNaissance = certificat.date_naissance
            ? new Date(certificat.date_naissance).toLocaleDateString("fr-FR")
            : "Non spécifié";

          const email = certificat.email || "";

          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .text(`Née le ${dateNaissance}   Email : ${email}`, 70, yPosition);

          // ===== SIGNATURES =====
          const signatureY = 460;

          doc
            .fontSize(styles.tinySize)
            .fillColor(styles.secondaryColor)
            .text(
              "Fait à Fianarantsoa, le " +
                (certificat.date_delivrance
                  ? new Date(certificat.date_delivrance).toLocaleDateString(
                      "fr-FR"
                    )
                  : new Date().toLocaleDateString("fr-FR")),
              50,
              signatureY,
              { width: 715, align: "center" }
            );

          const sigY = signatureY + 35;

          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text("L'Impétrant(e)", 120, sigY, { width: 150, align: "center" });

          doc
            .fontSize(styles.smallSize)
            .font(styles.bodyFont)
            .fillColor("#000000")
            .text("Le Directeur du Centre", 480, sigY, {
              width: 150,
              align: "center",
            });

          // ===== TEXTE SOUS LES SIGNATURES =====
          const formationY = sigY + 16;
          doc
            .fontSize(18)
            .font("Kuns")
            .fillColor("#EEEEEE")
            .text("FORMATION THEMATIQUE", 50, formationY, {
              width: 715,
              align: "center",
            });

          doc.end();
        } catch (error) {
          reject(error);
        }
      });
    } catch (error) {
      console.error("❌ Erreur dans Certificat.genererPDFCertificat:", error);
      throw error;
    }
  }
  // === MÉTHODES UTILITAIRES ===

  static async numeroExists(numero_certificat, excludeId = null) {
    try {
      let query =
        "SELECT id_certificat FROM certificat WHERE numero_certificat = $1";
      let params = [numero_certificat];

      if (excludeId) {
        query += " AND id_certificat != $2";
        params.push(excludeId);
      }

      const result = await pool.query(query, params);
      return result.rows.length > 0;
    } catch (error) {
      console.error("❌ Erreur dans Certificat.numeroExists:", error);
      throw error;
    }
  }

  static async verifierRelations(id_apprenti, id_formation) {
    try {
      const query = `
        SELECT 
          (SELECT COUNT(*) FROM apprenti WHERE id_apprenti = $1) as apprenti_exists,
          (SELECT COUNT(*) FROM formation WHERE id_formation = $2) as formation_exists
      `;
      const result = await pool.query(query, [id_apprenti, id_formation]);
      const { apprenti_exists, formation_exists } = result.rows[0];

      return {
        apprentiExists: parseInt(apprenti_exists) > 0,
        formationExists: parseInt(formation_exists) > 0,
      };
    } catch (error) {
      console.error("❌ Erreur dans Certificat.verifierRelations:", error);
      throw error;
    }
  }

  static async createAvecNotes(certificatData) {
    try {
      const { id_apprenti, id_formation } = certificatData;

      const notesQuery = `
      SELECT 
        n.id_note, 
        np.id_note_pratique,
        COALESCE(n.moyenne, 0) as moyenne_theorique,
        COALESCE(np.note_pratique, 0) as moyenne_pratique
      FROM apprenti a
      LEFT JOIN note n ON a.id_apprenti = n.id_apprenti
      LEFT JOIN matiere m ON n.id_matiere = m.id_matiere AND m.id_formation = $2
      LEFT JOIN notepratique np ON a.id_apprenti = np.id_apprenti AND np.id_formation = $2
      WHERE a.id_apprenti = $1
    `;

      const notesResult = await pool.query(notesQuery, [
        id_apprenti,
        id_formation,
      ]);
      const notes = notesResult.rows[0];

      console.log("📊 Notes trouvées pour l'apprenti:", notes);

      const certificatAvecNotes = {
        ...certificatData,
        id_note: notes?.id_note || null,
        id_note_pratique: notes?.id_note_pratique || null,
      };

      return await this.create(certificatAvecNotes);
    } catch (error) {
      console.error("❌ Erreur dans Certificat.createAvecNotes:", error);
      throw error;
    }
  }

  static async findAll() {
    try {
      const query = `
      SELECT 
        c.*,
        a.nom as apprenti_nom, 
        a.prenom as apprenti_prenom,
        a.date_naissance,
        a.email,
        a.telephone,
        a.adresse,
        f.metier as formation_metier,
        f.type_formation,
        f.date_debut,
        f.date_fin,
        CONCAT(EXTRACT(MONTH FROM AGE(f.date_fin, f.date_debut)) + 1, ' mois') as duree_formation,
        
        COALESCE((
          SELECT AVG(n2.note_theorique) 
          FROM note n2 
          WHERE n2.id_apprenti = c.id_apprenti 
          AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
        ), 0) as moyenne_theorique,
        
        COALESCE((
          SELECT np2.note_pratique 
          FROM notepratique np2 
          WHERE np2.id_apprenti = c.id_apprenti 
          AND np2.id_formation = c.id_formation
          LIMIT 1
        ), 0) as moyenne_pratique
        
      FROM certificat c
      LEFT JOIN apprenti a ON c.id_apprenti = a.id_apprenti
      LEFT JOIN formation f ON c.id_formation = f.id_formation
      ORDER BY c.date_delivrance DESC
    `;

      const result = await pool.query(query);

      // Fonction de calcul unifiée
      const calculerMoyenneGenerale = (
        moyenneTheorique,
        moyennePratique,
        typeFormation
      ) => {
        const typesFormationsDuales = [
          "Formation duale",
          "duale",
          "DUALE",
          "Duale",
          "formation dual",
          "dual",
          "professionnel_dual",
          "PROFESSIONNEL_DUAL",
          "Professionnel Dual",
          "professionnel dual",
        ];
        const isFormationDuale = typesFormationsDuales.includes(typeFormation);

        if (isFormationDuale && moyennePratique > 0) {
          return (moyenneTheorique + moyennePratique) / 2;
        } else {
          return moyenneTheorique;
        }
      };

      const certificatsCorriges = result.rows.map((certificat) => {
        const moyenneTheorique = parseFloat(certificat.moyenne_theorique) || 0;
        const moyennePratique = parseFloat(certificat.moyenne_pratique) || 0;

        // ✅ CORRECTION : Utiliser la fonction de calcul unifiée
        certificat.moyenne_generale = calculerMoyenneGenerale(
          moyenneTheorique,
          moyennePratique,
          certificat.type_formation
        );

        // Calcul de la mention
        const moyenne = certificat.moyenne_generale;
        if (moyenne >= 16) certificat.mention = "Très Bien";
        else if (moyenne >= 14) certificat.mention = "Bien";
        else if (moyenne >= 12) certificat.mention = "Assez Bien";
        else if (moyenne >= 10) certificat.mention = "Passable";
        else certificat.mention = "Non admis";

        return certificat;
      });

      console.log(
        `✅ ${certificatsCorriges.length} certificats chargés avec calcul des moyennes`
      );

      // Log des calculs pour debug
      certificatsCorriges.forEach((cert, index) => {
        console.log(
          `📊 Certificat ${index + 1}: ${cert.apprenti_prenom} ${
            cert.apprenti_nom
          } - ` +
            `Type: ${cert.type_formation}, ` +
            `Théorique: ${cert.moyenne_theorique}, Pratique: ${cert.moyenne_pratique}, ` +
            `Moyenne: ${cert.moyenne_generale}, Mention: ${cert.mention}`
        );
      });

      return certificatsCorriges;
    } catch (error) {
      console.error("❌ Erreur dans Certificat.findAll:", error);
      throw error;
    }
  }

  static async getStats() {
    try {
      const query = `
    SELECT 
      -- Nombre total de certificats
      COUNT(*) as total_certificats,
      
      -- Nombre de certificats par mention
      COUNT(CASE WHEN mention = 'Très Bien' THEN 1 END) as tres_bien,
      COUNT(CASE WHEN mention = 'Bien' THEN 1 END) as bien,
      COUNT(CASE WHEN mention = 'Assez Bien' THEN 1 END) as assez_bien,
      COUNT(CASE WHEN mention = 'Passable' THEN 1 END) as passable,
      COUNT(CASE WHEN mention = 'Non admis' THEN 1 END) as non_admis,
      
      -- Moyennes générales (éviter division par zéro)
      CASE 
        WHEN COUNT(*) > 0 THEN AVG(moyenne_generale)
        ELSE 0 
      END as moyenne_generale,
      
      CASE 
        WHEN COUNT(*) > 0 THEN AVG(moyenne_theorique)
        ELSE 0 
      END as moyenne_theorique,
      
      CASE 
        WHEN COUNT(*) > 0 THEN AVG(moyenne_pratique)
        ELSE 0 
      END as moyenne_pratique,
      
      -- Pourcentage de réussite (éviter division par zéro)
      CASE 
        WHEN COUNT(*) > 0 THEN
          ROUND(
            (COUNT(CASE WHEN moyenne_generale >= 10 THEN 1 END) * 100.0 / COUNT(*)),
            2
          )
        ELSE 0 
      END as taux_reussite,
      
      -- Nombre de certificats par formation
      COUNT(DISTINCT id_formation) as total_formations,
      
      -- Dernière mise à jour
      MAX(date_delivrance) as derniere_delivrance
      
    FROM (
      SELECT 
        c.*,
        a.nom as apprenti_nom, 
        a.prenom as apprenti_prenom,
        f.metier as formation_metier,
        
        -- Moyenne théorique
        COALESCE((
          SELECT AVG(n2.note_theorique) 
          FROM note n2 
          WHERE n2.id_apprenti = c.id_apprenti 
          AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
        ), 0) as moyenne_theorique,
        
        -- Note pratique
        COALESCE((
          SELECT np2.note_pratique 
          FROM notepratique np2 
          WHERE np2.id_apprenti = c.id_apprenti 
          AND np2.id_formation = c.id_formation
          LIMIT 1
        ), 0) as moyenne_pratique,
        
        -- Moyenne générale (avec protection contre division par zéro)
        CASE 
          WHEN (
            COALESCE((
              SELECT COUNT(*) FROM note n2 
              WHERE n2.id_apprenti = c.id_apprenti 
              AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
            ), 0) > 0
            OR 
            COALESCE((
              SELECT COUNT(*) FROM notepratique np2 
              WHERE np2.id_apprenti = c.id_apprenti 
              AND np2.id_formation = c.id_formation
            ), 0) > 0
          ) THEN (
            COALESCE((
              SELECT AVG(n2.note_theorique) 
              FROM note n2 
              WHERE n2.id_apprenti = c.id_apprenti 
              AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
            ), 0) +
            COALESCE((
              SELECT np2.note_pratique 
              FROM notepratique np2 
              WHERE np2.id_apprenti = c.id_apprenti 
              AND np2.id_formation = c.id_formation
              LIMIT 1
            ), 0)
          ) / 2
          ELSE 0
        END as moyenne_generale,
        
        -- Mention
        CASE 
          WHEN (
            CASE 
              WHEN (
                COALESCE((
                  SELECT COUNT(*) FROM note n2 
                  WHERE n2.id_apprenti = c.id_apprenti 
                  AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
                ), 0) > 0
                OR 
                COALESCE((
                  SELECT COUNT(*) FROM notepratique np2 
                  WHERE np2.id_apprenti = c.id_apprenti 
                  AND np2.id_formation = c.id_formation
                ), 0) > 0
              ) THEN (
                COALESCE((
                  SELECT AVG(n2.note_theorique) 
                  FROM note n2 
                  WHERE n2.id_apprenti = c.id_apprenti 
                  AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
                ), 0) +
                COALESCE((
                  SELECT np2.note_pratique 
                  FROM notepratique np2 
                  WHERE np2.id_apprenti = c.id_apprenti 
                  AND np2.id_formation = c.id_formation
                  LIMIT 1
                ), 0)
              ) / 2
              ELSE 0
            END
          ) >= 16 THEN 'Très Bien'
          WHEN (
            CASE 
              WHEN (
                COALESCE((
                  SELECT COUNT(*) FROM note n2 
                  WHERE n2.id_apprenti = c.id_apprenti 
                  AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
                ), 0) > 0
                OR 
                COALESCE((
                  SELECT COUNT(*) FROM notepratique np2 
                  WHERE np2.id_apprenti = c.id_apprenti 
                  AND np2.id_formation = c.id_formation
                ), 0) > 0
              ) THEN (
                COALESCE((
                  SELECT AVG(n2.note_theorique) 
                  FROM note n2 
                  WHERE n2.id_apprenti = c.id_apprenti 
                  AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
                ), 0) +
                COALESCE((
                  SELECT np2.note_pratique 
                  FROM notepratique np2 
                  WHERE np2.id_apprenti = c.id_apprenti 
                  AND np2.id_formation = c.id_formation
                  LIMIT 1
                ), 0)
              ) / 2
              ELSE 0
            END
          ) >= 14 THEN 'Bien'
          WHEN (
            CASE 
              WHEN (
                COALESCE((
                  SELECT COUNT(*) FROM note n2 
                  WHERE n2.id_apprenti = c.id_apprenti 
                  AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
                ), 0) > 0
                OR 
                COALESCE((
                  SELECT COUNT(*) FROM notepratique np2 
                  WHERE np2.id_apprenti = c.id_apprenti 
                  AND np2.id_formation = c.id_formation
                ), 0) > 0
              ) THEN (
                COALESCE((
                  SELECT AVG(n2.note_theorique) 
                  FROM note n2 
                  WHERE n2.id_apprenti = c.id_apprenti 
                  AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
                ), 0) +
                COALESCE((
                  SELECT np2.note_pratique 
                  FROM notepratique np2 
                  WHERE np2.id_apprenti = c.id_apprenti 
                  AND np2.id_formation = c.id_formation
                  LIMIT 1
                ), 0)
              ) / 2
              ELSE 0
            END
          ) >= 12 THEN 'Assez Bien'
          WHEN (
            CASE 
              WHEN (
                COALESCE((
                  SELECT COUNT(*) FROM note n2 
                  WHERE n2.id_apprenti = c.id_apprenti 
                  AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
                ), 0) > 0
                OR 
                COALESCE((
                  SELECT COUNT(*) FROM notepratique np2 
                  WHERE np2.id_apprenti = c.id_apprenti 
                  AND np2.id_formation = c.id_formation
                ), 0) > 0
              ) THEN (
                COALESCE((
                  SELECT AVG(n2.note_theorique) 
                  FROM note n2 
                  WHERE n2.id_apprenti = c.id_apprenti 
                  AND n2.id_matiere IN (SELECT id_matiere FROM matiere WHERE id_formation = c.id_formation)
                ), 0) +
                COALESCE((
                  SELECT np2.note_pratique 
                  FROM notepratique np2 
                  WHERE np2.id_apprenti = c.id_apprenti 
                  AND np2.id_formation = c.id_formation
                  LIMIT 1
                ), 0)
              ) / 2
              ELSE 0
            END
          ) >= 10 THEN 'Passable'
          ELSE 'Non admis'
        END as mention
        
      FROM certificat c
      LEFT JOIN apprenti a ON c.id_apprenti = a.id_apprenti
      LEFT JOIN formation f ON c.id_formation = f.id_formation
    ) as certificats_complets
    `;

      const result = await pool.query(query);
      const stats = result.rows[0];

      // S'assurer que toutes les valeurs sont définies
      return {
        total_certificats: parseInt(stats.total_certificats) || 0,
        tres_bien: parseInt(stats.tres_bien) || 0,
        bien: parseInt(stats.bien) || 0,
        assez_bien: parseInt(stats.assez_bien) || 0,
        passable: parseInt(stats.passable) || 0,
        non_admis: parseInt(stats.non_admis) || 0,
        moyenne_generale: parseFloat(stats.moyenne_generale) || 0,
        moyenne_theorique: parseFloat(stats.moyenne_theorique) || 0,
        moyenne_pratique: parseFloat(stats.moyenne_pratique) || 0,
        taux_reussite: parseFloat(stats.taux_reussite) || 0,
        total_formations: parseInt(stats.total_formations) || 0,
        derniere_delivrance: stats.derniere_delivrance || null,
      };
    } catch (error) {
      console.error("❌ Erreur dans Certificat.getStats:", error);

      // Retourner des statistiques par défaut en cas d'erreur
      return {
        total_certificats: 0,
        tres_bien: 0,
        bien: 0,
        assez_bien: 0,
        passable: 0,
        non_admis: 0,
        moyenne_generale: 0,
        moyenne_theorique: 0,
        moyenne_pratique: 0,
        taux_reussite: 0,
        total_formations: 0,
        derniere_delivrance: null,
      };
    }
  }
  static async diagnostiquerTableNote() {
    try {
      const result = await pool.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 'note' 
      ORDER BY ordinal_position
    `);
      console.log("🔍 Structure de la table NOTE:");
      result.rows.forEach((col) => {
        console.log(`   ${col.column_name} (${col.data_type})`);
      });
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur diagnostic table note:", error);
      throw error;
    }
  }
  static async genererPDFCertificatDebug(id_certificat) {
    try {
      console.log("🔍 Début génération PDF DEBUG pour:", id_certificat);

      // Test 1: Vérifier si le certificat existe
      const certificat = await this.findById(id_certificat);
      console.log("📋 Certificat trouvé:", !!certificat);

      if (!certificat) {
        throw new Error("Certificat non trouvé: " + id_certificat);
      }

      // Test 2: Vérifier les données essentielles
      console.log("📊 Données certificat:", {
        id: certificat.id_certificat,
        nom: certificat.apprenti_nom,
        prenom: certificat.apprenti_prenom,
        metier: certificat.formation_metier,
        moyenne_theorique: certificat.moyenne_theorique,
        moyenne_pratique: certificat.moyenne_pratique,
        mention: certificat.mention,
      });

      // Test 3: Générer un PDF très simple
      return new Promise((resolve, reject) => {
        try {
          const doc = new PDFDocument();
          const buffers = [];

          doc.on("data", (chunk) => buffers.push(chunk));
          doc.on("end", () => {
            console.log("✅ PDF DEBUG généré avec succès");
            resolve(Buffer.concat(buffers));
          });
          doc.on("error", (error) => {
            console.error("❌ Erreur PDF DEBUG:", error);
            reject(error);
          });

          // Contenu minimal
          doc.fontSize(20).text("CERTIFICAT DEBUG", 100, 100);
          doc.fontSize(12).text(`ID: ${id_certificat}`, 100, 130);
          doc.text(`Nom: ${certificat.apprenti_nom || "N/A"}`, 100, 150);
          doc.text(`Prénom: ${certificat.apprenti_prenom || "N/A"}`, 100, 165);
          doc.text(`Métier: ${certificat.formation_metier || "N/A"}`, 100, 180);
          doc.text(`Mention: ${certificat.mention || "N/A"}`, 100, 195);

          doc.end();
        } catch (error) {
          console.error("❌ Erreur dans génération PDF DEBUG:", error);
          reject(error);
        }
      });
    } catch (error) {
      console.error("❌ Erreur dans genererPDFCertificatDebug:", error);
      throw error;
    }
  }
  static async getProchainNumero() {
    try {
      console.log("🔢 Génération du prochain numéro de certificat...");

      // Méthode 1: Essayer de trouver le dernier numéro dans la base
      const query = `
      SELECT numero_certificat 
      FROM certificat 
      WHERE numero_certificat LIKE 'CCI-HM-CERT-%-%'
      ORDER BY date_delivrance DESC, id_certificat DESC 
      LIMIT 1
    `;

      const result = await pool.query(query);

      let nextSequence = 1;

      if (result.rows.length > 0) {
        const lastNumero = result.rows[0].numero_certificat;
        console.log("📋 Dernier numéro trouvé:", lastNumero);

        // Extraire la séquence du dernier numéro
        const match = lastNumero.match(/CCI-HM-CERT-(\d{4})-(\d+)/);
        if (match) {
          const lastYear = match[1];
          const lastSequence = parseInt(match[2]);
          const currentYear = new Date().getFullYear().toString();

          if (lastYear === currentYear) {
            nextSequence = lastSequence + 1;
          }
          // Si l'année change, on recommence à 1
        }
      }

      const year = new Date().getFullYear();
      const nextNumber = `CCI-HM-CERT-${year}-${nextSequence
        .toString()
        .padStart(3, "0")}`;

      console.log("✅ Prochain numéro généré:", nextNumber);
      return nextNumber;
    } catch (error) {
      console.error("❌ Erreur dans Certificat.getProchainNumero:", error);
      // Fallback manuel
      const year = new Date().getFullYear();
      const timestamp = new Date().getTime();
      const fallbackNumber = `CCI-HM-CERT-${year}-${timestamp
        .toString()
        .slice(-3)}`;
      console.log("🔄 Utilisation du numéro de fallback:", fallbackNumber);
      return fallbackNumber;
    }
  }
}

module.exports = Certificat;
