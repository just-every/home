import { initContactForm } from './form.js';
import { initSlips } from './parts/slips.js';
const form = document.getElementById('contact-form');
initContactForm(form);
initSlips(document.querySelector('.head-slips'), form);
