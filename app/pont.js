/* Le seul passage entre la fenêtre et l'ordinateur : une courte liste de gestes, rien d'autre. */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const G = {}; for (const k of ['charger', 'ecrire', 'effacer', 'deposer', 'menage', 'reseau', 'choisirReseau', 'changerCode', 'importer', 'convertir', 'dossier', 'societe', 'enregistrerSociete', 'apparence', 'sauvegarde', 'sauver', 'sansSauvegarde', 'dossierSauvegarde', 'choisirSauvegarde', 'protegerSauvegarde', 'enregistrerRapport', 'copier', 'montrer', 'ouvrirRapport', 'ouvrirCopie', 'lireCopie', 'reprendrePhotos', 'reprendreSociete', 'figer', 'fermerCopie', 'reprise']) G[k] = (...a) => ipcRenderer.invoke(k, ...a);
contextBridge.exposeInMainWorld('pont', { ...G,
  mac: process.platform === 'darwin', windows: process.platform === 'win32',
  versTel: (tel, etat) => ipcRenderer.send('versTel', tel, etat), repondre: (n, r) => ipcRenderer.send('reponse', n, r), range: () => ipcRenderer.send('range'), pret: () => ipcRenderer.send('pret'), barre: (fond, encre) => ipcRenderer.send('barre', fond, encre),
  surTel: f => ipcRenderer.on('tel', (e, m) => f(m)), surMenu: f => ipcRenderer.on('menu', (e, m) => f(m)) });
