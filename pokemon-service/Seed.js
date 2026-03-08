// pokemon-service/seed.js
// Run this ONCE to populate MongoDB with 60 Pokemon cards
// Usage: node seed.js

const mongoose = require('mongoose');

mongoose.connect('mongodb://localhost:27017/gamehub')
.then(() => console.log('✅ Connected to MongoDB: gamehub'))
.catch(err => { console.error('❌ MongoDB error:', err); process.exit(1); });

// ===================================
// SCHEMA
// ===================================
const PokemonCardSchema = new mongoose.Schema({
    name:       String,
    type:       String,
    attack:     Number,  // base attack power (40-80)
    weakness:   String,  // takes 2x damage from this type
    resistance: String,  // takes 0.5x damage from this type
    hp:         Number   // just for display
});

const PokemonCard = mongoose.model('PokemonCard', PokemonCardSchema);

// ===================================
// TYPE CHART
// weakness  = takes 2x from that type
// resistance = takes 0.5x from that type
// ===================================
// Types: Fire, Water, Grass, Electric, Psychic, Fighting,
//        Rock, Ice, Dragon, Dark, Steel, Normal

const cards = [
    // ── FIRE (weak: Water, resist: Grass) ──
    { name: 'Charmander',  type: 'Fire',     attack: 45, weakness: 'Water',    resistance: 'Grass',    hp: 60  },
    { name: 'Charmeleon',  type: 'Fire',     attack: 58, weakness: 'Water',    resistance: 'Grass',    hp: 75  },
    { name: 'Charizard',   type: 'Fire',     attack: 78, weakness: 'Water',    resistance: 'Grass',    hp: 90  },
    { name: 'Vulpix',      type: 'Fire',     attack: 42, weakness: 'Water',    resistance: 'Grass',    hp: 58  },
    { name: 'Ninetales',   type: 'Fire',     attack: 65, weakness: 'Water',    resistance: 'Grass',    hp: 80  },

    // ── WATER (weak: Electric, resist: Fire) ──
    { name: 'Squirtle',    type: 'Water',    attack: 44, weakness: 'Electric', resistance: 'Fire',     hp: 62  },
    { name: 'Wartortle',   type: 'Water',    attack: 57, weakness: 'Electric', resistance: 'Fire',     hp: 76  },
    { name: 'Blastoise',   type: 'Water',    attack: 77, weakness: 'Electric', resistance: 'Fire',     hp: 92  },
    { name: 'Psyduck',     type: 'Water',    attack: 46, weakness: 'Electric', resistance: 'Fire',     hp: 64  },
    { name: 'Slowpoke',    type: 'Water',    attack: 48, weakness: 'Electric', resistance: 'Fire',     hp: 68  },

    // ── GRASS (weak: Fire, resist: Water) ──
    { name: 'Bulbasaur',   type: 'Grass',    attack: 44, weakness: 'Fire',     resistance: 'Water',    hp: 60  },
    { name: 'Ivysaur',     type: 'Grass',    attack: 57, weakness: 'Fire',     resistance: 'Water',    hp: 75  },
    { name: 'Venusaur',    type: 'Grass',    attack: 76, weakness: 'Fire',     resistance: 'Water',    hp: 90  },
    { name: 'Oddish',      type: 'Grass',    attack: 40, weakness: 'Fire',     resistance: 'Water',    hp: 55  },
    { name: 'Gloom',       type: 'Grass',    attack: 55, weakness: 'Fire',     resistance: 'Water',    hp: 70  },

    // ── ELECTRIC (weak: Rock, resist: Electric) ──
    { name: 'Pikachu',     type: 'Electric', attack: 50, weakness: 'Rock',     resistance: 'Electric', hp: 60  },
    { name: 'Raichu',      type: 'Electric', attack: 66, weakness: 'Rock',     resistance: 'Electric', hp: 78  },
    { name: 'Voltorb',     type: 'Electric', attack: 48, weakness: 'Rock',     resistance: 'Electric', hp: 56  },
    { name: 'Electrode',   type: 'Electric', attack: 63, weakness: 'Rock',     resistance: 'Electric', hp: 74  },
    { name: 'Jolteon',     type: 'Electric', attack: 70, weakness: 'Rock',     resistance: 'Electric', hp: 80  },

    // ── PSYCHIC (weak: Dark, resist: Fighting) ──
    { name: 'Abra',        type: 'Psychic',  attack: 47, weakness: 'Dark',     resistance: 'Fighting', hp: 55  },
    { name: 'Kadabra',     type: 'Psychic',  attack: 60, weakness: 'Dark',     resistance: 'Fighting', hp: 70  },
    { name: 'Alakazam',    type: 'Psychic',  attack: 75, weakness: 'Dark',     resistance: 'Fighting', hp: 85  },
    { name: 'Slowbro',     type: 'Psychic',  attack: 62, weakness: 'Dark',     resistance: 'Fighting', hp: 80  },
    { name: 'Jynx',        type: 'Psychic',  attack: 60, weakness: 'Dark',     resistance: 'Fighting', hp: 72  },

    // ── FIGHTING (weak: Psychic, resist: Rock) ──
    { name: 'Machop',      type: 'Fighting', attack: 48, weakness: 'Psychic',  resistance: 'Rock',     hp: 65  },
    { name: 'Machoke',     type: 'Fighting', attack: 61, weakness: 'Psychic',  resistance: 'Rock',     hp: 78  },
    { name: 'Machamp',     type: 'Fighting', attack: 78, weakness: 'Psychic',  resistance: 'Rock',     hp: 90  },
    { name: 'Mankey',      type: 'Fighting', attack: 46, weakness: 'Psychic',  resistance: 'Rock',     hp: 60  },
    { name: 'Primeape',    type: 'Fighting', attack: 64, weakness: 'Psychic',  resistance: 'Rock',     hp: 78  },

    // ── ROCK (weak: Fighting, resist: Normal) ──
    { name: 'Geodude',     type: 'Rock',     attack: 46, weakness: 'Fighting', resistance: 'Normal',   hp: 62  },
    { name: 'Graveler',    type: 'Rock',     attack: 59, weakness: 'Fighting', resistance: 'Normal',   hp: 76  },
    { name: 'Golem',       type: 'Rock',     attack: 76, weakness: 'Fighting', resistance: 'Normal',   hp: 88  },
    { name: 'Onix',        type: 'Rock',     attack: 52, weakness: 'Fighting', resistance: 'Normal',   hp: 70  },
    { name: 'Rhyhorn',     type: 'Rock',     attack: 56, weakness: 'Fighting', resistance: 'Normal',   hp: 74  },

    // ── ICE (weak: Fire, resist: Ice) ──
    { name: 'Dewgong',     type: 'Ice',      attack: 53, weakness: 'Fire',     resistance: 'Ice',      hp: 70  },
    { name: 'Cloyster',    type: 'Ice',      attack: 68, weakness: 'Fire',     resistance: 'Ice',      hp: 80  },
    { name: 'Jynx',        type: 'Ice',      attack: 58, weakness: 'Fire',     resistance: 'Ice',      hp: 72  },
    { name: 'Lapras',      type: 'Ice',      attack: 64, weakness: 'Fire',     resistance: 'Ice',      hp: 82  },
    { name: 'Articuno',    type: 'Ice',      attack: 75, weakness: 'Fire',     resistance: 'Ice',      hp: 90  },

    // ── DRAGON (weak: Ice, resist: Fire) ──
    { name: 'Dratini',     type: 'Dragon',   attack: 48, weakness: 'Ice',      resistance: 'Fire',     hp: 62  },
    { name: 'Dragonair',   type: 'Dragon',   attack: 62, weakness: 'Ice',      resistance: 'Fire',     hp: 78  },
    { name: 'Dragonite',   type: 'Dragon',   attack: 80, weakness: 'Ice',      resistance: 'Fire',     hp: 92  },
    { name: 'Aerodactyl',  type: 'Dragon',   attack: 68, weakness: 'Ice',      resistance: 'Fire',     hp: 82  },
    { name: 'Gyarados',    type: 'Dragon',   attack: 72, weakness: 'Ice',      resistance: 'Fire',     hp: 86  },

    // ── DARK (weak: Fighting, resist: Psychic) ──
    { name: 'Meowth',      type: 'Dark',     attack: 42, weakness: 'Fighting', resistance: 'Psychic',  hp: 58  },
    { name: 'Persian',     type: 'Dark',     attack: 57, weakness: 'Fighting', resistance: 'Psychic',  hp: 74  },
    { name: 'Gengar',      type: 'Dark',     attack: 70, weakness: 'Fighting', resistance: 'Psychic',  hp: 82  },
    { name: 'Haunter',     type: 'Dark',     attack: 58, weakness: 'Fighting', resistance: 'Psychic',  hp: 70  },
    { name: 'Gastly',      type: 'Dark',     attack: 44, weakness: 'Fighting', resistance: 'Psychic',  hp: 56  },

    // ── STEEL (weak: Fire, resist: Dragon) ──
    { name: 'Magnemite',   type: 'Steel',    attack: 44, weakness: 'Fire',     resistance: 'Dragon',   hp: 58  },
    { name: 'Magneton',    type: 'Steel',    attack: 58, weakness: 'Fire',     resistance: 'Dragon',   hp: 74  },
    { name: 'Steelix',     type: 'Steel',    attack: 68, weakness: 'Fire',     resistance: 'Dragon',   hp: 84  },
    { name: 'Scizor',      type: 'Steel',    attack: 72, weakness: 'Fire',     resistance: 'Dragon',   hp: 86  },
    { name: 'Forretress',  type: 'Steel',    attack: 60, weakness: 'Fire',     resistance: 'Dragon',   hp: 76  },

    // ── NORMAL (weak: Fighting, resist: Normal) ──
    { name: 'Eevee',       type: 'Normal',   attack: 42, weakness: 'Fighting', resistance: 'Normal',   hp: 58  },
    { name: 'Snorlax',     type: 'Normal',   attack: 72, weakness: 'Fighting', resistance: 'Normal',   hp: 88  },
    { name: 'Tauros',      type: 'Normal',   attack: 60, weakness: 'Fighting', resistance: 'Normal',   hp: 76  },
    { name: 'Kangaskhan',  type: 'Normal',   attack: 62, weakness: 'Fighting', resistance: 'Normal',   hp: 78  },
    { name: 'Dodrio',      type: 'Normal',   attack: 56, weakness: 'Fighting', resistance: 'Normal',   hp: 70  },
];

async function seed() {
    try {
        const existing = await PokemonCard.countDocuments();
        if (existing >= 60) {
            console.log(`✅ Already have ${existing} cards in DB. Skipping seed.`);
            console.log('   (Delete the pokemon_cards collection to re-seed)');
            mongoose.disconnect();
            return;
        }

        await PokemonCard.deleteMany({});
        console.log('🗑️  Cleared existing cards');

        let inserted = 0;
        for (const card of cards) {
            await PokemonCard.create(card);
            inserted++;
            console.log(`  [${inserted}/60] Inserted: ${card.name} (${card.type}) ATK:${card.attack}`);
        }

        console.log(`\n✅ Done! ${inserted} Pokemon cards inserted into MongoDB`);
        console.log('   Collection: gamehub.pokemon_cards');
        console.log('\n📊 Type breakdown:');
        const types = [...new Set(cards.map(c => c.type))];
        for (const t of types) {
            const count = cards.filter(c => c.type === t).length;
            console.log(`   ${t}: ${count} cards`);
        }
    } catch (err) {
        console.error('❌ Seed error:', err);
    } finally {
        mongoose.disconnect();
    }
}

seed();