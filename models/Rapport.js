// models/Rapport.js - VERSION AMÉLIORÉE AVEC TOUTES LES INFORMATIONS
const pool = require("../config/database");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");

class Rapport {
  // === CONFIGURATION DU STYLE ===
  static STYLES = {
    couleurs: {
      primaire: "#2c3e50",
      secondaire: "#34495e",
      accent: "#7f8c8d",
      texte: "#2c3e50",
      fond: "#ffffff",
      ligne: "#bdc3c7",
      succes: "#27ae60",
      echec: "#e74c3c",
      avertissement: "#f39c12",
    },
    polices: {
      titre: "Helvetica-Bold",
      sousTitre: "Helvetica-Bold",
      corps: "Helvetica",
      corpsGras: "Helvetica-Bold",
    },
    tailles: {
      titre: 18,
      sousTitre: 12,
      corps: 9,
      petit: 8,
      grand: 10,
    },
    marges: {
      page: 25,
      interSection: 8,
      interLigne: 5,
      bloc: 8,
    },
  };

  // === GÉNÉRER LE RAPPORT COMPLET ===
  static async genererRapportComplet(id_apprenti, id_formation) {
    try {
      console.log(
        `📊 Génération du rapport pour apprenti: ${id_apprenti}, formation: ${id_formation}`
      );

      const query = `SELECT * FROM generer_rapport_apprenti_complet($1, $2)`;
      const result = await pool.query(query, [id_apprenti, id_formation]);

      if (result.rows.length === 0) {
        throw new Error(
          "Aucun rapport généré pour cet apprenti et cette formation"
        );
      }

      const rapport = result.rows[0];

      // Nettoyer et parser les données JSONB
      const jsonFields = ["matieres", "notes_theoriques", "note_pratique"];

      jsonFields.forEach((field) => {
        if (rapport[field] && typeof rapport[field] === "string") {
          try {
            rapport[field] = JSON.parse(rapport[field]);
          } catch (e) {
            console.warn(`Erreur parsing ${field} JSON:`, e);
            rapport[field] =
              field === "matieres" || field === "notes_theoriques" ? [] : null;
          }
        }
      });

      // Assurer que toutes les propriétés nécessaires existent
      const rapportNettoye = {
        // Informations apprenti
        nom_apprenti: rapport.nom_apprenti || "",
        prenom_apprenti: rapport.prenom_apprenti || "",
        date_naissance_apprenti: rapport.date_naissance_apprenti || "",
        sexe_apprenti: rapport.sexe_apprenti || "",
        adresse_apprenti: rapport.adresse_apprenti || "Non spécifiée",
        email_apprenti: rapport.email_apprenti || "",
        telephone_apprenti: rapport.telephone_apprenti || "",
        statut_apprenti: rapport.statut_apprenti || "",
        niveau_etude_apprenti: rapport.niveau_etude_apprenti || "",
        situation_professionnelle_apprenti:
          rapport.situation_professionnelle_apprenti || "",

        // Informations formation
        metier_formation: rapport.metier_formation || "",
        type_formation: rapport.type_formation || "",
        description_formation: rapport.description_formation || "",
        date_debut_formation: rapport.date_debut_formation || "",
        date_fin_formation: rapport.date_fin_formation || "",
        lieu_theorique_formation:
          rapport.lieu_theorique_formation || "Non spécifié",
        duree_formation: Number(rapport.duree_formation) || 0,

        // Informations matières
        matieres: Array.isArray(rapport.matieres) ? rapport.matieres : [],
        total_matieres: Number(rapport.total_matieres) || 0,
        matieres_notees: Number(rapport.matieres_notees) || 0,
        total_coefficient: Number(rapport.total_coefficient) || 0,
        notes_theoriques: Array.isArray(rapport.notes_theoriques)
          ? rapport.notes_theoriques
          : [],
        note_pratique: rapport.note_pratique || null,

        // Informations stage/entreprise
        entreprise_stage: rapport.entreprise_stage || "",
        adresse_entreprise_stage: rapport.adresse_entreprise_stage || "",
        encadrant_stage: rapport.encadrant_stage || "",
        tuteur_stage: rapport.tuteur_stage || "",
        date_debut_stage: rapport.date_debut_stage || "",
        date_fin_stage: rapport.date_fin_stage || "",
        evaluation_stage: rapport.evaluation_stage || "",
        lieu_pratique:
          rapport.lieu_pratique ||
          rapport.lieu_pratique_formation ||
          "Non spécifié",
        duree_stage: Number(rapport.duree_stage) || 0,
        statut_stage: rapport.statut_stage || "",

        // Informations présences
        total_seances: Number(rapport.total_seances) || 0,
        seances_presentes: Number(rapport.seances_presentes) || 0,
        seances_absentes: Number(rapport.seances_absentes) || 0,
        seances_retard: Number(rapport.seances_retard) || 0,

        // Informations certificat
        numero_certificat: rapport.numero_certificat || "N/A",
        date_delivrance_certificat: rapport.date_delivrance_certificat || "",
        fichier_pdf_certificat: rapport.fichier_pdf_certificat || "",
        statut_certificat: rapport.statut_certificat || "Non éligible",

        // Informations moyennes
        moyenne_theorique_seule: Number(rapport.moyenne_theorique_seule) || 0,
        moyenne_pratique_seule: Number(rapport.moyenne_pratique_seule) || 0,
        moyenne_generale: Number(rapport.moyenne_generale) || 0,
        note_minimale_theorique: Number(rapport.note_minimale_theorique) || 0,
        note_maximale_theorique: Number(rapport.note_maximale_theorique) || 0,
        mention_generale: this.getMention(
          Number(rapport.moyenne_generale) || 0
        ),
        decision_finale: rapport.decision_finale || "En attente",
        statut_general:
          Number(rapport.moyenne_generale) >= 10 ? "VALIDÉ" : "NON VALIDÉ",

        // Autres
        numero_rapport: rapport.numero_rapport || "N/A",
        id_apprenti: id_apprenti,
        id_formation: id_formation,
      };

      console.log(
        `✅ Rapport généré avec succès (numéro: ${rapportNettoye.numero_rapport})`
      );
      return rapportNettoye;
    } catch (error) {
      console.error("❌ Erreur dans Rapport.genererRapportComplet:", error);
      throw error;
    }
  }

  // === GÉNÉRER LE PDF DU RAPPORT ===
  static async genererPDFRapport(id_apprenti, id_formation) {
    console.log(`🔄 Début génération PDF pour ${id_apprenti}/${id_formation}`);

    return new Promise(async (resolve, reject) => {
      let doc = null;
      const buffers = [];

      try {
        // 1. Récupérer les données
        const rapport = await this.genererRapportComplet(
          id_apprenti,
          id_formation
        );
        this.currentRapportNumero = rapport.numero_rapport;

        // 2. Créer le document PDF
        doc = new PDFDocument({
          size: "A4",
          margin: this.STYLES.marges.page,
          autoFirstPage: true,
          bufferPages: true,
          pdfVersion: "1.5",
        });

        // 3. Gestion du buffer
        doc.on("data", (chunk) => buffers.push(chunk));

        doc.on("end", () => {
          try {
            const pdfBuffer = Buffer.concat(buffers);
            if (pdfBuffer.length < 100) {
              reject(new Error(`PDF trop petit (${pdfBuffer.length} bytes)`));
              return;
            }
            resolve({ pdf: pdfBuffer, rapport: rapport });
          } catch (bufferError) {
            reject(new Error(`Erreur traitement PDF: ${bufferError.message}`));
          }
        });

        doc.on("error", (error) => {
          reject(new Error(`Erreur génération PDF: ${error.message}`));
        });

        // 4. GÉNÉRATION DU CONTENU
        this.ajouterEnTete(doc, rapport);
        this.ajouterTableauUnique(doc, rapport);
        this.ajouterPiedPage(doc);

        doc.end();
      } catch (error) {
        console.error("🔥 Erreur fatale dans genererPDFRapport:", error);
        if (doc) doc.end();
        reject(error);
      }
    });
  }

  // === MÉTHODES DE GÉNÉRATION ===

  static ajouterEnTete(doc, rapport) {
    doc.moveDown(1.5);

    // Titre principal
    doc
      .font(this.STYLES.polices.titre)
      .fontSize(this.STYLES.tailles.titre)
      .fillColor(this.STYLES.couleurs.primaire)
      .text("LES INFORMATIONS D'UN APPRENTI", {
        align: "center",
      });

    doc.moveDown(0.5);

    // Ligne de séparation
    const pageWidth = doc.page.width;
    doc
      .moveTo((pageWidth - 180) / 2, doc.y)
      .lineTo((pageWidth + 180) / 2, doc.y)
      .lineWidth(0.8)
      .strokeColor(this.STYLES.couleurs.accent)
      .stroke();

    doc.moveDown(0.8);

    // Informations en 2 lignes
    const ligne1Y = doc.y;

    // Ligne 1: Apprenti et Formation
    doc
      .font(this.STYLES.polices.corpsGras)
      .fontSize(this.STYLES.tailles.corps)
      .text("Apprenti:", this.STYLES.marges.page, ligne1Y);

    doc
      .font(this.STYLES.polices.corps)
      .text(
        `${rapport.prenom_apprenti} ${rapport.nom_apprenti}`,
        this.STYLES.marges.page + 55,
        ligne1Y
      );

    doc
      .font(this.STYLES.polices.corpsGras)
      .text("Formation:", pageWidth / 2 + 20, ligne1Y);

    doc
      .font(this.STYLES.polices.corps)
      .text(rapport.metier_formation, pageWidth / 2 + 85, ligne1Y, {
        width: 200,
      });

    // Ligne 2: Période et Numéro
    const ligne2Y = ligne1Y + 12;

    doc
      .font(this.STYLES.polices.corpsGras)
      .fontSize(this.STYLES.tailles.petit)
      .fillColor(this.STYLES.couleurs.accent)
      .text("Période:", this.STYLES.marges.page, ligne2Y);

    doc
      .font(this.STYLES.polices.corps)
      .text(
        `${new Date(rapport.date_debut_formation).toLocaleDateString(
          "fr-FR"
        )} - ${new Date(rapport.date_fin_formation).toLocaleDateString(
          "fr-FR"
        )}`,
        this.STYLES.marges.page + 45,
        ligne2Y,
        { width: 180 }
      );

    doc
      .font(this.STYLES.polices.corpsGras)
      .text("N° Rapport:", pageWidth / 2 + 20, ligne2Y);

    doc
      .font(this.STYLES.polices.corps)
      .text(rapport.numero_rapport, pageWidth / 2 + 85, ligne2Y);

    doc.y = ligne2Y + 15;

    // Ligne de séparation avant le tableau
    doc
      .moveTo(this.STYLES.marges.page, doc.y)
      .lineTo(pageWidth - this.STYLES.marges.page, doc.y)
      .lineWidth(0.5)
      .strokeColor(this.STYLES.couleurs.ligne)
      .stroke();

    doc.moveDown(1);
  }

  static ajouterTableauUnique(doc, rapport) {
    const pageWidth = doc.page.width;
    const marge = this.STYLES.marges.page;
    const largeurUtile = pageWidth - 2 * marge;
    const ligneH = 19;

    // Configuration des colonnes
    const colonnes = [
      { label: "SECTION", width: 70 },
      { label: "DÉTAIL", width: 130 },
      { label: "VALEUR", width: 220 },
      { label: "STATUT", width: 60 },
      { label: "REMARQUE", width: 60 },
    ];

    // Dessiner en-tête du tableau
    const headerY = doc.y;
    doc
      .rect(marge, headerY, largeurUtile, ligneH)
      .fillColor(this.STYLES.couleurs.primaire)
      .fill()
      .strokeColor(this.STYLES.couleurs.primaire)
      .stroke();

    let xCourant = marge;
    colonnes.forEach((colonne, index) => {
      doc
        .font(this.STYLES.polices.corpsGras)
        .fontSize(8)
        .fillColor("#ffffff")
        .text(colonne.label, xCourant + 4, headerY + 4, {
          width: colonne.width - 8,
          align: "center",
        });

      if (index < colonnes.length - 1) {
        doc
          .moveTo(xCourant + colonne.width, headerY)
          .lineTo(xCourant + colonne.width, headerY + ligneH)
          .strokeColor("#ffffff")
          .stroke();
      }
      xCourant += colonne.width;
    });

    let yCourant = headerY + ligneH;
    let ligneIndex = 0;

    // SECTION 1: INFORMATIONS PERSONNELLES (avec toutes les nouvelles informations)
    const infosPersonnelles = [
      {
        section: "IDENTITÉ",
        detail: "Nom complet",
        valeur: `${rapport.prenom_apprenti} ${rapport.nom_apprenti}`,
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Date naissance",
        valeur: rapport.date_naissance_apprenti
          ? new Date(rapport.date_naissance_apprenti).toLocaleDateString(
              "fr-FR"
            )
          : "Non spécifiée",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Sexe",
        valeur: rapport.sexe_apprenti === "M" ? "Masculin" : "Féminin",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Adresse",
        valeur: rapport.adresse_apprenti,
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Email",
        valeur: rapport.email_apprenti || "-",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Téléphone",
        valeur: rapport.telephone_apprenti || "-",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Statut",
        valeur: rapport.statut_apprenti || "-",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Niveau étude",
        valeur: rapport.niveau_etude_apprenti || "-",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Situation professionnelle",
        valeur: rapport.situation_professionnelle_apprenti || "Non spécifiée",
        statut: "",
        remarque: "",
      },
    ];

    for (const info of infosPersonnelles) {
      this.ajouterLigneTableau(
        doc,
        marge,
        largeurUtile,
        colonnes,
        yCourant,
        ligneH,
        ligneIndex,
        info
      );
      yCourant += ligneH;
      ligneIndex++;
    }

    // SECTION 2: INFORMATIONS FORMATION
    const titreFormationY = yCourant;
    this.ajouterTitreSection(
      doc,
      marge,
      largeurUtile,
      titreFormationY,
      ligneH,
      ligneIndex,
      "FORMATION"
    );
    yCourant += ligneH;
    ligneIndex++;

    const infosFormation = [
      {
        section: "",
        detail: "Type",
        valeur: rapport.type_formation,
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Description",
        valeur: rapport.description_formation || "Non spécifiée",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Durée",
        valeur: `${rapport.duree_formation} jours`,
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Lieu théorique",
        valeur: rapport.lieu_theorique_formation,
        statut: "",
        remarque: "",
      },
    ];

    for (const info of infosFormation) {
      this.ajouterLigneTableau(
        doc,
        marge,
        largeurUtile,
        colonnes,
        yCourant,
        ligneH,
        ligneIndex,
        info
      );
      yCourant += ligneH;
      ligneIndex++;
    }

    // SECTION 3: INFORMATIONS STAGE/ENTREPRISE
    const titreStageY = yCourant;
    this.ajouterTitreSection(
      doc,
      marge,
      largeurUtile,
      titreStageY,
      ligneH,
      ligneIndex,
      "STAGE"
    );
    yCourant += ligneH;
    ligneIndex++;

    const infosStage = [
      {
        section: "",
        detail: "Entreprise",
        valeur: rapport.entreprise_stage || "Non spécifiée",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Adresse entreprise",
        valeur: rapport.adresse_entreprise_stage || "Non spécifiée",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Encadrant",
        valeur: rapport.encadrant_stage || "Non spécifié",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Tuteur",
        valeur: rapport.tuteur_stage || "Non spécifié",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Période stage",
        valeur:
          rapport.date_debut_stage && rapport.date_fin_stage
            ? `${new Date(rapport.date_debut_stage).toLocaleDateString(
                "fr-FR"
              )} - ${new Date(rapport.date_fin_stage).toLocaleDateString(
                "fr-FR"
              )}`
            : "Non spécifiée",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Durée stage",
        valeur:
          rapport.duree_stage > 0
            ? `${rapport.duree_stage} jours`
            : "Non spécifiée",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Lieu pratique",
        valeur: rapport.lieu_pratique,
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Statut stage",
        valeur: rapport.statut_stage || "Non spécifié",
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Évaluation stage",
        valeur: rapport.evaluation_stage || "Non évalué",
        statut: "",
        remarque: "",
      },
    ];

    for (const info of infosStage) {
      this.ajouterLigneTableau(
        doc,
        marge,
        largeurUtile,
        colonnes,
        yCourant,
        ligneH,
        ligneIndex,
        info
      );
      yCourant += ligneH;
      ligneIndex++;
    }

    // SECTION 4: RÉSULTATS ACADÉMIQUES
    const titreResultatsY = yCourant;
    this.ajouterTitreSection(
      doc,
      marge,
      largeurUtile,
      titreResultatsY,
      ligneH,
      ligneIndex,
      "RÉSULTATS ACADÉMIQUES"
    );
    yCourant += ligneH;
    ligneIndex++;

    const notePratiqueValue = rapport.note_pratique
      ? typeof rapport.note_pratique === "object" &&
        rapport.note_pratique.note_pratique !== undefined
        ? rapport.note_pratique.note_pratique
        : rapport.note_pratique
      : null;

    const resultats = [
      {
        section: "",
        detail: "Moyenne théorique",
        valeur: rapport.moyenne_theorique_seule?.toFixed(1) + "/20",
        statut: rapport.moyenne_theorique_seule >= 10 ? "VALIDÉ" : "NON VALIDÉ",
        remarque: this.getMentionCourt(rapport.moyenne_theorique_seule),
      },
      {
        section: "",
        detail: "Moyenne pratique",
        valeur:
          notePratiqueValue !== null
            ? notePratiqueValue.toFixed(1) + "/20"
            : "Non noté",
        statut:
          notePratiqueValue !== null
            ? notePratiqueValue >= 10
              ? "VALIDÉ"
              : "NON VALIDÉ"
            : "NON ÉVALUÉ",
        remarque:
          notePratiqueValue !== null
            ? this.getMentionCourt(notePratiqueValue)
            : "-",
      },
      {
        section: "",
        detail: "MOYENNE GÉNÉRALE",
        valeur: rapport.moyenne_generale?.toFixed(1) + "/20",
        statut: rapport.moyenne_generale >= 10 ? "ADMIS" : "NON ADMIS",
        remarque: this.getMentionCourt(rapport.moyenne_generale),
      },
    ];

    // Ajouter statistiques matières
    resultats.push({
      section: "",
      detail: "MATIÈRES (total/notées)",
      valeur: `${rapport.total_matieres}/${rapport.matieres_notees}`,
      statut: rapport.matieres_notees > 0 ? "NOTÉ" : "EN ATT.",
      remarque: `Coef total: ${rapport.total_coefficient}`,
    });

    for (const resultat of resultats) {
      this.ajouterLigneResultat(
        doc,
        marge,
        largeurUtile,
        colonnes,
        yCourant,
        ligneH,
        ligneIndex,
        resultat
      );
      yCourant += ligneH;
      ligneIndex++;
    }

    // SECTION 5: PRÉSENCES
    const titrePresencesY = yCourant;
    this.ajouterTitreSection(
      doc,
      marge,
      largeurUtile,
      titrePresencesY,
      ligneH,
      ligneIndex,
      "PRÉSENCES"
    );
    yCourant += ligneH;
    ligneIndex++;

    const tauxPresence =
      rapport.total_seances > 0
        ? ((rapport.seances_presentes / rapport.total_seances) * 100).toFixed(1)
        : 0;

    const presences = [
      {
        section: "",
        detail: "Total séances",
        valeur: rapport.total_seances.toString(),
        statut: "",
        remarque: "",
      },
      {
        section: "",
        detail: "Séances absentes",
        valeur: rapport.seances_absentes.toString(),
        statut: rapport.seances_absentes > 0 ? "ATTENTION" : "OK",
        remarque: rapport.seances_absentes > 0 ? "Signalées" : "Aucune",
      },
    ];

    for (const presence of presences) {
      this.ajouterLigneTableau(
        doc,
        marge,
        largeurUtile,
        colonnes,
        yCourant,
        ligneH,
        ligneIndex,
        presence
      );
      yCourant += ligneH;
      ligneIndex++;
    }

    // SECTION 6: CERTIFICAT
    const titreCertificatY = yCourant;
    this.ajouterTitreSection(
      doc,
      marge,
      largeurUtile,
      titreCertificatY,
      ligneH,
      ligneIndex,
      "CERTIFICAT"
    );
    yCourant += ligneH;
    ligneIndex++;

    const dateDelivrance = rapport.date_delivrance_certificat
      ? new Date(rapport.date_delivrance_certificat).toLocaleDateString("fr-FR")
      : "Non délivré";

    const certificatInfos = [
      {
        section: "",
        detail: "Numéro certificat",
        valeur: rapport.numero_certificat,
        statut:
          rapport.statut_certificat === "delivre" ? "DÉLIVRÉ" : "EN ATTENTE",
        remarque: "",
      },
      {
        section: "",
        detail: "Date délivrance",
        valeur: dateDelivrance,
        statut: "",
        remarque: "",
      },
    ];

    for (const cert of certificatInfos) {
      this.ajouterLigneTableau(
        doc,
        marge,
        largeurUtile,
        colonnes,
        yCourant,
        ligneH,
        ligneIndex,
        cert
      );
      yCourant += ligneH;
      ligneIndex++;
    }

    // SECTION 7: MATIÈRES DÉTAILLÉES (si espace)
    if (yCourant < 700 - 80) {
      const espaceRestant = 700 - yCourant - 80;
      const lignesPossibles = Math.floor(espaceRestant / ligneH) - 1;

      if (lignesPossibles > 3) {
        const titreMatieresY = yCourant;
        this.ajouterTitreSection(
          doc,
          marge,
          largeurUtile,
          titreMatieresY,
          ligneH,
          ligneIndex,
          "MATIÈRES DÉTAILLÉES"
        );
        yCourant += ligneH;
        ligneIndex++;

        const matieresAffichees = Math.min(
          rapport.matieres.length,
          lignesPossibles
        );

        for (let i = 0; i < matieresAffichees; i++) {
          const matiere = rapport.matieres[i];
          const note = rapport.notes_theoriques.find(
            (n) => n && n.id_matiere === matiere.id_matiere
          );
          const noteValue = note ? note.note_theorique : null;
          const mention =
            noteValue !== null ? this.getMentionCourt(noteValue) : "Non noté";
          const statut =
            noteValue !== null
              ? noteValue >= 10
                ? "VALIDÉ"
                : "NON"
              : "EN ATT.";

          const ligneMatiere = {
            section: "",
            detail: matiere.nom_matiere || "Matière",
            valeur: noteValue !== null ? `${noteValue.toFixed(1)}/20` : "-",
            statut: statut,
            remarque: `Coef: ${matiere.coefficient || 1}`,
          };

          this.ajouterLigneTableau(
            doc,
            marge,
            largeurUtile,
            colonnes,
            yCourant,
            ligneH,
            ligneIndex,
            ligneMatiere
          );
          yCourant += ligneH;
          ligneIndex++;

          if (yCourant > 700 - 80) break;
        }

        if (rapport.matieres.length > matieresAffichees) {
          const ligneSupplementaires = {
            section: "",
            detail: "...",
            valeur: `${rapport.matieres.length - matieresAffichees} autres`,
            statut: "",
            remarque: "Voir détail complet",
          };
          this.ajouterLigneTableau(
            doc,
            marge,
            largeurUtile,
            colonnes,
            yCourant,
            ligneH,
            ligneIndex,
            ligneSupplementaires
          );
          yCourant += ligneH;
        }
      }
    }

    // SECTION 8: SYNTHÈSE FINALE
    if (yCourant < 700 - 50) {
      const titreSynthY = yCourant;
      this.ajouterTitreSection(
        doc,
        marge,
        largeurUtile,
        titreSynthY,
        ligneH,
        ligneIndex,
        "SYNTHÈSE"
      );
      yCourant += ligneH;
      ligneIndex++;

      const synthese = [
        {
          section: "",
          detail: "Décision finale",
          valeur: rapport.decision_finale || "En attente",
          statut: rapport.statut_general,
          remarque: "",
        },
        {
          section: "",
          detail: "Mention générale",
          valeur: rapport.mention_generale,
          statut: "",
          remarque: rapport.moyenne_generale?.toFixed(1) + "/20",
        },
      ];

      for (const synth of synthese) {
        this.ajouterLigneTableau(
          doc,
          marge,
          largeurUtile,
          colonnes,
          yCourant,
          ligneH,
          ligneIndex,
          synth
        );
        yCourant += ligneH;
        ligneIndex++;
      }
    }
  }

  // === MÉTHODES UTILITAIRES POUR LE TABLEAU ===

  static ajouterTitreSection(
    doc,
    marge,
    largeurUtile,
    y,
    ligneH,
    ligneIndex,
    titre
  ) {
    // Fond titre
    if (ligneIndex % 2 === 0) {
      doc.rect(marge, y, largeurUtile, ligneH).fillColor("#e8f4f8").fill();
    }

    // Bordures
    doc
      .rect(marge, y, largeurUtile, ligneH)
      .strokeColor(this.STYLES.couleurs.ligne)
      .stroke();

    // Texte titre
    doc
      .font(this.STYLES.polices.corpsGras)
      .fontSize(9)
      .fillColor(this.STYLES.couleurs.primaire)
      .text(titre, marge + 10, y + 4);
  }

  static ajouterLigneTableau(
    doc,
    marge,
    largeurUtile,
    colonnes,
    y,
    ligneH,
    ligneIndex,
    data
  ) {
    const { section, detail, valeur, statut, remarque } = data;

    // Fond alterné
    if (ligneIndex % 2 === 0) {
      doc.rect(marge, y, largeurUtile, ligneH).fillColor("#f8f9fa").fill();
    }

    // Bordures
    doc
      .rect(marge, y, largeurUtile, ligneH)
      .strokeColor(this.STYLES.couleurs.ligne)
      .stroke();

    let xCourant = marge;

    // Section
    if (section) {
      doc
        .font(this.STYLES.polices.corpsGras)
        .fontSize(8)
        .fillColor(this.STYLES.couleurs.primaire)
        .text(section, xCourant + 4, y + 4, {
          width: colonnes[0].width - 8,
          align: "left",
        });
    }
    xCourant += colonnes[0].width;

    // Détail
    doc
      .font(this.STYLES.polices.corps)
      .fontSize(8)
      .fillColor(this.STYLES.couleurs.texte)
      .text(detail, xCourant + 4, y + 4, {
        width: colonnes[1].width - 8,
        align: "left",
      });
    xCourant += colonnes[1].width;

    // Valeur
    doc
      .font(this.STYLES.polices.corps)
      .fontSize(8)
      .fillColor(this.STYLES.couleurs.texte)
      .text(valeur || "-", xCourant + 4, y + 4, {
        width: colonnes[2].width - 8,
        align: "left",
      });
    xCourant += colonnes[2].width;

    // Statut
    if (statut) {
      const statutCouleur =
        statut.includes("VALIDÉ") ||
        statut.includes("ADMIS") ||
        statut === "OK" ||
        statut === "BON" ||
        statut === "DÉLIVRÉ"
          ? this.STYLES.couleurs.succes
          : statut.includes("NON") ||
            statut === "ATTENTION" ||
            statut === "FAIBLE"
          ? this.STYLES.couleurs.echec
          : this.STYLES.couleurs.avertissement;

      doc
        .font(this.STYLES.polices.corpsGras)
        .fontSize(8)
        .fillColor(statutCouleur)
        .text(statut, xCourant + 4, y + 4, {
          width: colonnes[3].width - 8,
          align: "center",
        });
    }
    xCourant += colonnes[3].width;

    // Remarque
    if (remarque) {
      doc
        .font(this.STYLES.polices.corps)
        .fontSize(8)
        .fillColor(this.STYLES.couleurs.accent)
        .text(remarque, xCourant + 4, y + 4, {
          width: colonnes[4].width - 8,
          align: "center",
        });
    }

    // Lignes verticales
    for (let i = 1; i < colonnes.length; i++) {
      const xLigne =
        marge + colonnes.slice(0, i).reduce((sum, col) => sum + col.width, 0);
      doc
        .moveTo(xLigne, y)
        .lineTo(xLigne, y + ligneH)
        .strokeColor(this.STYLES.couleurs.ligne)
        .stroke();
    }
  }

  static ajouterLigneResultat(
    doc,
    marge,
    largeurUtile,
    colonnes,
    y,
    ligneH,
    ligneIndex,
    data
  ) {
    const { section, detail, valeur, statut, remarque } = data;
    const isImportant = detail.includes("MOYENNE GÉNÉRALE");

    // Fond alterné
    if (ligneIndex % 2 === 0) {
      const fillColor = isImportant ? "#e8f4f8" : "#f8f9fa";
      doc.rect(marge, y, largeurUtile, ligneH).fillColor(fillColor).fill();
    }

    // Bordures
    doc
      .rect(marge, y, largeurUtile, ligneH)
      .strokeColor(this.STYLES.couleurs.ligne)
      .stroke();

    let xCourant = marge;

    // Section (vide pour résultats)
    xCourant += colonnes[0].width;

    // Détail
    const fontDetail = isImportant
      ? this.STYLES.polices.corpsGras
      : this.STYLES.polices.corps;
    doc
      .font(fontDetail)
      .fontSize(isImportant ? 9 : 8)
      .fillColor(this.STYLES.couleurs.texte)
      .text(detail, xCourant + 4, y + 4, {
        width: colonnes[1].width - 8,
        align: "left",
      });
    xCourant += colonnes[1].width;

    // Valeur avec couleur selon performance
    let valeurCouleur = this.STYLES.couleurs.texte;
    const valeurNum = parseFloat(valeur);

    if (detail.includes("Moyenne") || detail.includes("Taux")) {
      valeurCouleur =
        valeurNum >= 10
          ? this.STYLES.couleurs.succes
          : this.STYLES.couleurs.echec;
    }

    doc
      .font(this.STYLES.polices.corpsGras)
      .fontSize(isImportant ? 10 : 8)
      .fillColor(valeurCouleur)
      .text(valeur || "-", xCourant + 4, y + 4, {
        width: colonnes[2].width - 8,
        align: "center",
      });
    xCourant += colonnes[2].width;

    // Statut
    if (statut) {
      const statutCouleur =
        statut.includes("VALIDÉ") ||
        statut.includes("ADMIS") ||
        statut === "OK" ||
        statut === "BON" ||
        statut === "NOTÉ"
          ? this.STYLES.couleurs.succes
          : statut.includes("NON") ||
            statut === "ATTENTION" ||
            statut === "FAIBLE"
          ? this.STYLES.couleurs.echec
          : this.STYLES.couleurs.avertissement;

      doc
        .font(this.STYLES.polices.corpsGras)
        .fontSize(8)
        .fillColor(statutCouleur)
        .text(statut, xCourant + 4, y + 4, {
          width: colonnes[3].width - 8,
          align: "center",
        });
    }
    xCourant += colonnes[3].width;

    // Remarque
    if (remarque) {
      doc
        .font(this.STYLES.polices.corps)
        .fontSize(8)
        .fillColor(this.STYLES.couleurs.accent)
        .text(remarque, xCourant + 4, y + 4, {
          width: colonnes[4].width - 8,
          align: "center",
        });
    }

    // Lignes verticales
    for (let i = 1; i < colonnes.length; i++) {
      const xLigne =
        marge + colonnes.slice(0, i).reduce((sum, col) => sum + col.width, 0);
      doc
        .moveTo(xLigne, y)
        .lineTo(xLigne, y + ligneH)
        .strokeColor(this.STYLES.couleurs.ligne)
        .stroke();
    }
  }

  static ajouterPiedPage(doc) {
    const pageHeight = doc.page.height;
    const footerY = pageHeight - 20;

    doc
      .font(this.STYLES.polices.corps)
      .fontSize(7)
      .fillColor(this.STYLES.couleurs.accent)
      .text(
        `Rapport N° ${
          this.currentRapportNumero || "N/A"
        } | Généré le ${new Date().toLocaleDateString("fr-FR")}`,
        this.STYLES.marges.page,
        footerY,
        {
          width: doc.page.width - 2 * this.STYLES.marges.page,
          align: "center",
        }
      );
  }

  // === MÉTHODES UTILITAIRES ===

  static getMention(note) {
    if (note >= 16) return "Très Bien";
    if (note >= 14) return "Bien";
    if (note >= 12) return "Assez Bien";
    if (note >= 10) return "Passable";
    return "Insuffisant";
  }

  static getMentionCourt(note) {
    if (note >= 16) return "TB";
    if (note >= 14) return "B";
    if (note >= 12) return "AB";
    if (note >= 10) return "P";
    return "I";
  }

  // === MÉTHODES EXISTANTES (conservées) ===

  static async sauvegarderPDF(rapport, pdfBuffer) {
    try {
      const nomFichier = `rapport_${rapport.id_apprenti}_${
        rapport.id_formation
      }_${Date.now()}.pdf`;
      const chemin = path.join(__dirname, "../public/rapports", nomFichier);

      const dossier = path.dirname(chemin);
      if (!fs.existsSync(dossier)) {
        fs.mkdirSync(dossier, { recursive: true });
      }

      fs.writeFileSync(chemin, pdfBuffer);

      console.log(`✅ PDF sauvegardé: ${chemin}`);
      return { chemin, nomFichier };
    } catch (error) {
      console.error("❌ Erreur sauvegarde PDF:", error);
      throw error;
    }
  }

  static async telechargerRapportPDF(id_apprenti, id_formation) {
    try {
      const { pdf, rapport } = await this.genererPDFRapport(
        id_apprenti,
        id_formation
      );
      return { pdf, rapport };
    } catch (error) {
      console.error("❌ Erreur téléchargement PDF:", error);
      throw error;
    }
  }

  static async genererEtSauvegarderRapport(id_apprenti, id_formation) {
    try {
      const { pdf, rapport } = await this.genererPDFRapport(
        id_apprenti,
        id_formation
      );
      const fichier = await this.sauvegarderPDF(rapport, pdf);

      return {
        rapport: rapport,
        fichier: fichier,
        pdfBuffer: pdf,
      };
    } catch (error) {
      console.error("❌ Erreur génération+sauvegarde:", error);
      throw error;
    }
  }

  static async getRapportsByApprenti(id_apprenti) {
    try {
      const query = `
        SELECT DISTINCT r.id_formation, f.metier, f.type_formation,
               f.date_debut, f.date_fin,
               (SELECT numero_rapport FROM generer_rapport_apprenti_complet($1, r.id_formation) LIMIT 1) as dernier_rapport
        FROM Reinscription r
        JOIN Formation f ON r.id_formation = f.id_formation
        WHERE r.id_apprenti = $1 AND r.statut = 'validee'
        ORDER BY f.date_debut DESC
      `;

      const result = await pool.query(query, [id_apprenti]);
      return result.rows;
    } catch (error) {
      console.error("❌ Erreur getRapportsByApprenti:", error);
      throw error;
    }
  }
}

module.exports = Rapport;
