const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const day = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export const money = (paise) => rupees.format(paise / 100);
export const date = (iso) => day.format(new Date(iso));
export const groupDigits = (number) => number.replace(/(\d{4})(?=\d)/g, '$1 ');
export const lastFour = (number) => `•••• ${number.slice(-4)}`;
