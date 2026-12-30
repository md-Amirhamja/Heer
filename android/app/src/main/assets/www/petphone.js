/* The phone carries the cat: touches are handled outside this page. She rests between moves, to save the battery. */
let petSay = () => {}, calm = 0; const awake = ms => { document.documentElement.classList.remove('calm'); clearTimeout(calm); calm = setTimeout(() => document.documentElement.classList.add('calm'), ms); };
window.pet = { on: f => { window.petSay = petSay = s => { awake(s === 'work' ? 9e5 : 6000); f(s); }; setTimeout(() => petSay('hello'), 400); }, move: d => { awake(5000); PetLegs.move(d); }, edge: async d => PetLegs.edge(d), tap() {}, over() {}, grab() {}, drag() {}, drop() {}, menu() {} };
setInterval(() => { if (Math.random() < .5) awake(5000); }, 15000);
