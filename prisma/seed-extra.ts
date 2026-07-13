import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

const additionalQuestions: Record<string, string[]> = {
  basiques: [
    "Quelle est ta carte de restaurant idéale ?",
    "As-tu déjà fait quelque chose de complètement idiot pour rire ?",
    "Quelle est ta façon de célébrer les petites victoires du quotidien ?",
    "Préfères-ti les réunions en famille ou entre amis ?",
    "Quel est ton objet le plus inutile mais que tu adores ?",
    "As-tu déjà écrit un journal intime ?",
    "Quelle est ta façon de te préparer pour un événement spécial ?",
    "Si tu pouvais repeindre le monde entier, quelle couleur choisirais-tu ?",
    "Quel est ton arbre préféré ?",
  ],
  reflexion: [
    "Penses-tu que nous rions assez ensemble ?",
    "Comment imagines-tu notre premier grand achat ensemble ?",
    "Penses-tu que nous acceptons bien les imperfections de l'autre ?",
  ],
  philosophiques: [
    "Penses-tu que l'humilité est la plus grande force ?",
    "Si tu pouvais savoir si Dieu existe, le voudrais-tu vraiment ?",
    "Quelle est la chose la plus mystérieuse de l'univers selon toi ?",
    "Penses-tu que la vérité est toujours libératrice ?",
  ],
  torrides: [
    "Quelle est la chose la plus torride qu'on ait faite en voyage ?",
    "Comment aimes-tu qu'on te fasse les preliminaires ?",
    "Quelle est la chose la plus intime que tu aies partagée avec moi en paroles ?",
    "Comment réagis-tu quand je te souffle dans le cou ?",
    "Quelle est la chose la plus excitante qui t'est arrivée par surprise ?",
    "Comment aimes-ti qu'on te regarde quand tu sors de la douche ?",
    "Quelle est la chose la plus sensuelle qu'on ait faite le matin ?",
    "Qu'est-ce qui te rend irrésistible selon toi ?",
    "Comment aimes-ti qu'on te réveille la nuit pour un moment intime ?",
  ],
  torrides_promax: [
    "Quelle est la chose la plus dévergondée que tu aimerais qu'on fasse en vacances ?",
    "Si tu devais me donner un ordre coquin, que serait-ce ?",
    "Quelle est la chose la plus torride que tu as envie d'essayer dans un lieu insolite ?",
    "Quel est ton jeu de rôle le plus excitant qu'on n'a jamais fait ?",
    "Quelle est la chose la plus interdite qui te tente en public ?",
    "Si tu pouvais choisir une tenue très coquine pour moi, que choisirais-tu ?",
    "Quelle est la chose la plus cochonne que tu as vue dans un film et aimerais essayer ?",
    "Quel est ton fantasme le plus inavouable impliquant un lieu interdit ?",
    "Quelle est la chose la plus torride que tu voudrais qu'on essaie dans une voiture ?",
    "Si tu devais me surprendre au lit de façon totalement inattendue, comment le ferais-tu ?",
    "Quelle est la chose la plus erotique que tu imagines sous la douche ?",
    "Quel est ton scenario le plus coquin qu'on n'a jamais abordé ?",
    "Quelle est la chose la plus osée que tu voudrais qu'on fasse en extérieur ?",
  ],
  dilemmes_absurdes: [
    "Tu préfères ne plus jamais pouvoir utiliser de fourchette ou ne plus jamais utiliser de cuillère ?",
    "Tu préfères ne plus jamais pouvoir dire bonjour ou ne plus jamais dire au revoir ?",
    "Tu préfères avoir un nez qui grandit quand tu mens ou des oreilles qui bougent quand tu mens ?",
    "Tu préfères ne plus jamais pouvoir regarder le ciel ou ne plus jamais regarder la mer ?",
    "Tu préfères ne plus jamais pouvoir faire de selfie ou ne plus jamais prendre de photos de groupe ?",
    "Tu préfères ne plus jamais pouvoir utiliser de sac à dos ou ne plus jamais utiliser de sac à main ?",
    "Tu préfères ne plus jamais pouvoir utiliser de carte bancaire ou ne plus jamais utiliser d'espèces ?",
    "Tu préfères ne plus jamais pouvoir porter de lunettes ou devoir en porter 3 paires ?",
    "Tu préfères ne plus jamais pouvoir manger de sushi ou ne plus jamais manger de pizza ?",
    "Tu préfères ne plus jamais pouvoir utiliser de sauveteuse ou ne plus jamais pouvoir utiliser d'ascenseur ?",
  ],
};

async function main() {
  console.log('Adding additional questions...');

  for (const [category, questions] of Object.entries(additionalQuestions)) {
    const existingCount = await db.question.count({ where: { category } });
    const needed = 100 - existingCount;
    if (needed <= 0) {
      console.log(`${category}: already has ${existingCount}, skipping`);
      continue;
    }

    const toAdd = questions.slice(0, needed);
    console.log(`Adding ${toAdd.length} to ${category} (was ${existingCount})`);

    for (const text of toAdd) {
      await db.question.create({ data: { text, category } });
    }
  }

  // Final count
  for (const cat of Object.keys(additionalQuestions)) {
    const count = await db.question.count({ where: { category: cat } });
    console.log(`${cat}: ${count} questions`);
  }
  const total = await db.question.count();
  console.log(`Total: ${total} questions`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await db.$disconnect(); });