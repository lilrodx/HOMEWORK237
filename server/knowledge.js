// HomeWork237 — knowledge base for the Ask HomeWork AI advisor.
// General knowledge about common jobs, house types and places in Cameroon.
// RULES (see POST /api/ask):
//  - Pay/rent figures NEVER live here. Pay and rent come only from live
//    listings in the database, at answer time.
//  - If a job, house type or place is not in here, the advisor must say
//    "I don't have details on that one yet" — never invent facts.
//  - Location entries are general guidance about an area, not a guarantee
//    about a specific street or house.
// Each entry has English, French and Pidgin text so the advisor can answer
// in the language the user asked in.

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// JOBS — what the work involves, skills/tools, documents usually asked for,
// advantages, disadvantages, risks to watch for.
// ---------------------------------------------------------------------------
const JOBS = {
  plumber: {
    label: 'Plumber', aliases: ['plumbing', 'plombier', 'plomba'],
    en: {
      what: 'A plumber installs and repairs water pipes, taps, toilets, sinks, showers and water tanks in houses, offices and on building sites. Most days are call-outs: a leak here, a blocked toilet there, a new installation somewhere else.',
      skills: 'Pipe cutting and joining, reading a simple plan, basic welding/soldering, a wrench set, a pipe cutter, thread tape and sealant. Many plumbers learn on the job with a boss before working alone.',
      docs: 'National ID card; many employers also ask for a clean-record check, and a photo of past work helps a lot.',
      pros: ['Work is everywhere — every house and office needs a plumber sooner or later.', 'You can start small with a few tools and grow by word of mouth.', 'Pay is often per job, so a busy week pays well.'],
      cons: ['Work is physical and sometimes dirty — blocked drains and leaks.', 'Income is not steady: quiet weeks happen, and some clients pay late.', 'You may be called at night or on Sundays for emergencies.'],
      check: ['Agree the price before you start, and get it in writing (even a WhatsApp message).', 'Never pay a plumber in full before the work is done — pay in parts.', 'Check the poster has an ID and reviews on HomeWork237 before you go.'],
    },
    fr: {
      what: 'Le plombier installe et répare les tuyaux, robinets, toilettes, éviers et citernes dans les maisons, les bureaux et sur les chantiers. La plupart des jours, ce sont des appels : une fuite ici, des toilettes bouchées là, une nouvelle installation ailleurs.',
      skills: 'Couper et assembler les tuyaux, lire un plan simple, soudure de base, clés, coupe-tube, ruban et mastic. Beaucoup apprennent sur le tas avec un patron avant de travailler seuls.',
      docs: 'Carte nationale d’identité ; beaucoup d’employeurs demandent aussi un casier judiciaire vierge, et une photo de vos travaux aide beaucoup.',
      pros: ['Du travail partout — chaque maison et chaque bureau a besoin d’un plombier.', 'On peut commencer petit avec quelques outils et grandir par le bouche-à-oreille.', 'Le salaire est souvent par tâche, donc une semaine chargée paie bien.'],
      cons: ['Travail physique et parfois sale — canalisations bouchées et fuites.', 'Revenu irrégulier : des semaines calmes, et certains clients paient tard.', 'On peut vous appeler la nuit ou le dimanche pour une urgence.'],
      check: ['Fixez le prix avant de commencer, et par écrit (même un message WhatsApp).', 'Ne payez jamais un plombier en entier avant la fin du travail — payez par étapes.', 'Vérifiez que l’annonceur a une pièce d’identité et des avis sur HomeWork237.'],
    },
    pidgin: {
      what: 'Plomba na di pesin wey dey fix water pipe, tap, toilet, sink and water tank for haus, office and buildin site. Most days na call dem dey call am: leak for here, toilet block for there, new work for somewhere else.',
      skills: 'Cut and join pipe, read small plan, small welding, wrench set, pipe cutter, tape and sealant. Plenty plomba dem learn di work with dia boss before dem start alone.',
      docs: 'National ID card; plenty employer dem go ask for clean record too, and photo of work wey you don do before go help well well.',
      pros: ['Work dey everywhere — every haus and office go need plomba one day.', 'You fit start small with few tools and grow as people talk about you.', 'Pay na mostly per job, so busy week go pay well.'],
      cons: ['Di work strong for body and sometimes dirty — block drain and leak.', 'Moni no dey steady: some week quiet, and some client dem dey pay late.', 'Dem fit call you for night or Sunday for emergency.'],
      check: ['Agree price before you start, and put am for writing (even WhatsApp message).', 'No pay plomba full moni before work finish — pay small small.', 'Check say di poster get ID and review for HomeWork237 before you go.'],
    },
  },
  farmer: {
    label: 'Farmer', aliases: ['farming', 'agriculture', 'cultivateur', 'agriculteur', 'fama'],
    en: {
      what: 'A farmer grows crops (maize, cassava, plantain, vegetables) or raises animals, then sells the harvest at the market or to buyers. The day starts early: clearing, planting, weeding, watering, harvesting, then carrying produce to sell.',
      skills: 'Knowing the seasons and soils, using a hoe/machete, planting and spacing, handling fertiliser and pesticides safely, storing produce so it does not rot.',
      docs: 'National ID card; for farm work for someone else, an ID and a reference from a previous farm help.',
      pros: ['You work for yourself and feed your own family first.', 'Demand for food never stops — people must eat every day.', 'You can start on a small plot and grow it.'],
      cons: ['Rain decides a lot: too little or too much rain can spoil a season.', 'Produce rots fast without storage or transport to market.', 'Income comes in seasons, not every month.'],
      check: ['Agree the price before harvest day, and check the market price the same week.', 'Never pay for seed or tools before you have seen them.', 'If you sell to a buyer, get the payment terms in writing first.'],
    },
    fr: {
      what: 'L’agriculteur cultive (maïs, manioc, plantain, légumes) ou élève des animaux, puis vend la récolte au marché ou à des acheteurs. La journée commence tôt : défricher, semer, désherber, arroser, récolter, puis transporter au marché.',
      skills: 'Connaître les saisons et les sols, manier houe et machette, semis et espacement, engrais et pesticides en sécurité, stockage pour éviter la pourriture.',
      docs: 'Carte nationale d’identité ; pour travailler dans une ferme, une pièce et une référence d’une ancienne ferme aident.',
      pros: ['On travaille pour soi et on nourrit d’abord sa famille.', 'La demande de nourriture ne s’arrête jamais — on mange tous les jours.', 'On peut commencer sur une petite parcelle et grandir.'],
      cons: ['La pluie décide de beaucoup : trop ou trop peu peut gâcher une saison.', 'Les produits pourrissent vite sans stockage ni transport vers le marché.', 'Le revenu vient par saison, pas chaque mois.'],
      check: ['Fixez le prix avant le jour de la récolte, et vérifiez le prix du marché la même semaine.', 'Ne payez jamais les semences ou outils avant de les avoir vus.', 'Si vous vendez à un acheteur, mettez les conditions de paiement par écrit d’abord.'],
    },
    pidgin: {
      what: 'Fama na pesin wey dey grow crop (maize, cassava, plantain, vegetable) or raise animal, then sell di harvest for market or to buyer. Day dey start early: clear farm, plant, weed, water, harvest, then carry produce go sell.',
      skills: 'Know season and soil, use hoe and machete, plant and space well, use fertiliser and medicine for plant with care, store produce make e no spoil.',
      docs: 'National ID card; for work for another pesin farm, ID and reference from old farm go help.',
      pros: ['You dey work for yourself and feed your family first.', 'People must chop every day, so demand for food no dey stop.', 'You fit start for small plot and grow am.'],
      cons: ['Rain dey decide plenty: too small or too much rain fit spoil season.', 'Produce dey spoil quick if no storage or transport go market.', 'Moni dey come per season, no be every month.'],
      check: ['Agree price before harvest day, and check market price di same week.', 'No pay for seed or tools before you see dem.', 'If you sell to buyer, put payment talk for writing first.'],
    },
  },
  driver: {
    label: 'Driver', aliases: ['driving', 'chauffeur', 'conducteur', 'draiva'],
    en: {
      what: 'A driver moves people or goods: taxi, moto-taxi, delivery van, truck or a private car for a family or a business. Days are long, mostly on the road, with waiting time between trips.',
      skills: 'A valid driving licence for the vehicle, knowing the town’s quarters and short cuts, basic car checks (oil, water, tyres), calm driving in traffic.',
      docs: 'Driving licence, national ID card; many employers ask for a clean-record check and a reference from a previous owner.',
      pros: ['Work is available every day in a big town.', 'Tips and extra trips can add to the pay.', 'You know the town better than almost anyone.'],
      cons: ['Long hours sitting, traffic jams and bad roads wear you out.', 'Fuel and repairs eat into the money if the vehicle is yours.', 'Road accidents are a real risk — drive carefully.'],
      check: ['Check the vehicle’s papers and condition before you accept a driving job.', 'Agree who pays for fuel and repairs before the first trip.', 'Never hand over money to "secure" a driving job — a real employer does not ask for that.'],
    },
    fr: {
      what: 'Le chauffeur transporte des personnes ou des marchandises : taxi, moto-taxi, camionnette de livraison, camion ou voiture privée pour une famille ou une entreprise. Les journées sont longues, surtout sur la route, avec des attentes entre les courses.',
      skills: 'Permis de conduire valable pour le véhicule, connaître les quartiers et les raccourcis, contrôles de base (huile, eau, pneus), conduite calme dans les embouteillages.',
      docs: 'Permis de conduire, carte nationale d’identité ; beaucoup d’employeurs demandent un casier vierge et une référence d’un ancien patron.',
      pros: ['Du travail chaque jour dans une grande ville.', 'Les pourboires et les courses en plus augmentent le salaire.', 'Vous connaissez la ville mieux que presque tout le monde.'],
      cons: ['Longues heures assis, embouteillages et mauvaises routes fatiguent.', 'Carburant et réparations mangent l’argent si le véhicule est à vous.', 'Les accidents de la route sont un vrai risque — conduisez prudemment.'],
      check: ['Vérifiez les papiers et l’état du véhicule avant d’accepter.', 'Fixez qui paie le carburant et les réparations avant le premier trajet.', 'Ne remettez jamais d’argent pour « sécuriser » un poste de chauffeur — un vrai employeur ne demande pas ça.'],
    },
    pidgin: {
      what: 'Draiva na pesin wey dey carry people or load: taxi, moto-taxi, delivery van, truck or private car for family or business. Day long, mostly for road, with waiting time between trip.',
      skills: 'Valid driving licence for di moto, know town quarter and short cut, small car check (oil, water, tyre), drive calm for traffic.',
      docs: 'Driving licence, national ID card; plenty employer go ask clean record and reference from old oga.',
      pros: ['Work dey every day for big town.', 'Tip and extra trip fit add for di pay.', 'You know di town pass almost everybody.'],
      cons: ['Long hour for sit down, traffic and bad road dey tire pesin.', 'Fuel and repair go chop di moni if moto na your own.', 'Road accident na real risk — drive with care.'],
      check: ['Check moto paper and condition before you accept di driving work.', 'Agree who go pay fuel and repair before first trip.', 'No give moni to "secure" driving job — real employer no dey ask for dat.'],
    },
  },
  cook: {
    label: 'Cook', aliases: ['cooking', 'cuisinier', 'cuisine', 'kuk'],
    en: {
      what: 'A cook prepares meals in a home, a restaurant, a canteen or for events. The day is chopping, cooking, serving and cleaning, often starting very early for breakfast or market runs.',
      skills: 'Knowing local dishes and how to season them, cooking for many people at once, food hygiene, managing a small budget for the market.',
      docs: 'National ID card; a health booklet is sometimes asked for restaurant work.',
      pros: ['Good cooks are always in demand — homes, restaurants and events.', 'You can cook from home and sell plates to neighbours.', 'Tips and free meals are common.'],
      cons: ['Long hours standing, heat from the fire or stove.', 'Weekends and holidays are the busest days — you work when others rest.', 'Burns and cuts happen if you rush.'],
      check: ['Agree the menu, the number of people and the pay before cooking day.', 'Buy the ingredients yourself only if the money was given upfront for the market.', 'Check the kitchen (water, gas, light) before you accept a live-in cooking job.'],
    },
    fr: {
      what: 'Le cuisinier prépare les repas dans une maison, un restaurant, une cantine ou pour des événements. La journée, c’est découper, cuisiner, servir et nettoyer, souvent très tôt pour le petit-déjeuner ou le marché.',
      skills: 'Connaître les plats locaux et les assaisonnements, cuisiner pour beaucoup de personnes, hygiène alimentaire, gérer un petit budget pour le marché.',
      docs: 'Carte nationale d’identité ; un carnet de santé est parfois demandé pour les restaurants.',
      pros: ['Les bons cuisiniers sont toujours demandés — maisons, restaurants, événements.', 'On peut cuisiner chez soi et vendre des plats aux voisins.', 'Pourboires et repas gratuits sont fréquents.'],
      cons: ['Longues heures debout, chaleur du feu ou de la cuisinière.', 'Week-ends et fêtes sont les jours les plus chargés — on travaille quand les autres se reposent.', 'Brûlures et coupures si on se précipite.'],
      check: ['Fixez le menu, le nombre de personnes et le salaire avant le jour de cuisine.', 'N’achetez les ingrédients vous-même que si l’argent du marché a été donné d’avance.', 'Vérifiez la cuisine (eau, gaz, lumière) avant d’accepter un poste de cuisinier logé.'],
    },
    pidgin: {
      what: 'Kuk na pesin wey dey cook food for haus, restaurant, canteen or for event. Day na chop, cook, serve and clean, often very early for breakfast or market run.',
      skills: 'Know local food and how to season am, cook for plenty people at once, keep food clean, manage small moni for market.',
      docs: 'National ID card; health book dem fit ask for restaurant work.',
      pros: ['Good kuk dem always dey find — haus, restaurant and event.', 'You fit cook for your haus and sell plate to neighbour.', 'Tip and free food dey common.'],
      cons: ['Long hour for stand, heat from fire or stove.', 'Weekend and holiday na di busiest day — you dey work when others dey rest.', 'Burn and cut fit happen if you rush.'],
      check: ['Agree menu, number of people and pay before cooking day.', 'Buy ingredient yourself only if dem don give market moni before.', 'Check kitchen (water, gas, light) before you accept live-in cooking work.'],
    },
  },
  cleaner: {
    label: 'Cleaner', aliases: ['cleaning', 'menage', 'kliner', 'housekeeper'],
    en: {
      what: 'A cleaner keeps homes, offices or shops clean: sweeping, mopping, washing, dusting, laundry and sometimes ironing. Most jobs are a few hours a day, several days a week.',
      skills: 'Knowing which product for which surface, working fast and carefully, handling a washing machine and iron, being trusted in someone’s home.',
      docs: 'National ID card; a reference from a previous home is very valuable.',
      pros: ['Easy to start — little equipment needed.', 'Several small jobs can add up to a full income.', 'Regular clients become steady work.'],
      cons: ['Physical work, and cleaning products can irritate skin and breathing.', 'Pay is often low per hour — check the total before you accept.', 'Some employers add extra tasks without extra pay.'],
      check: ['Agree exactly which rooms and tasks, how many hours, and the pay.', 'Ask who provides the soap, brooms and gloves.', 'Never accept "come and clean first, we will talk money later".'],
    },
    fr: {
      what: 'L’agent d’entretien garde maisons, bureaux ou boutiques propres : balayer, laver, dépoussiérer, lessive et parfois repassage. La plupart des postes sont quelques heures par jour, plusieurs jours par semaine.',
      skills: 'Savoir quel produit pour quelle surface, travailler vite et soigneusement, machine à laver et fer à repasser, être digne de confiance chez quelqu’un.',
      docs: 'Carte nationale d’identité ; une référence d’une ancienne maison est très précieuse.',
      pros: ['Facile à commencer — peu de matériel nécessaire.', 'Plusieurs petits postes peuvent faire un revenu complet.', 'Les clients réguliers deviennent un travail stable.'],
      cons: ['Travail physique, et les produits peuvent irriter la peau et la respiration.', 'Le salaire horaire est souvent bas — vérifiez le total avant d’accepter.', 'Certains employeurs ajoutent des tâches sans payer plus.'],
      check: ['Fixez exactement quelles pièces et tâches, combien d’heures, et le salaire.', 'Demandez qui fournit savon, balais et gants.', 'N’acceptez jamais « venez nettoyer d’abord, on parlera d’argent après ».'],
    },
    pidgin: {
      what: 'Kliner na pesin wey dey keep haus, office or shop clean: sweep, mop, wash, dust, laundry and sometimes iron. Most work na few hour per day, plenty day per week.',
      skills: 'Know which soap for which place, work fast and with care, use washing machine and iron, make pesin fit trust you for dia haus.',
      docs: 'National ID card; reference from old haus dey very useful.',
      pros: ['Easy to start — small tins you need.', 'Plenty small work fit join make full moni.', 'Regular client dem become steady work.'],
      cons: ['Work strong for body, and soap fit worry skin and breath.', 'Pay per hour often small — check total before you accept.', 'Some oga dey add extra work without extra pay.'],
      check: ['Agree exactly which room and work, how many hour, and di pay.', 'Ask who go provide soap, broom and glove.', 'No accept "come clean first, we go talk moni later".'],
    },
  },
  builder: {
    label: 'Builder / Mason', aliases: ['mason', 'bricklayer', 'macon', 'maçon', 'construction', 'bilda'],
    en: {
      what: 'A builder/mason builds walls, foundations, plastering and small concrete work on houses and sites. Days are on site from early morning, mixing, laying blocks, measuring and finishing.',
      skills: 'Mixing mortar and concrete, laying blocks straight and level, reading a simple plan, using a trowel, level and string line.',
      docs: 'National ID card; for big sites a safety helmet and boots are often required.',
      pros: ['Building never stops in growing towns — work is steady when construction is busy.', 'Skilled masons earn more than day labourers.', 'You can move up to foreman or take your own small contracts.'],
      cons: ['Heavy, dusty, hot work — injuries to back, hands and eyes are common.', 'Pay can be per day and stop when it rains or the site pauses.', 'Working at height is dangerous without proper safety.'],
      check: ['Agree daily pay or price per job, and when you will be paid.', 'Ask who provides the tools and safety gear.', 'Never work on a site with no safety measures for height work.'],
    },
    fr: {
      what: 'Le maçon construit murs, fondations, enduits et petits ouvrages en béton pour les maisons et les chantiers. Les journées commencent tôt : mélanger, poser les parpaings, mesurer et finir.',
      skills: 'Mélanger mortier et béton, poser les parpaings droit et de niveau, lire un plan simple, truelle, niveau et cordeau.',
      docs: 'Carte nationale d’identité ; sur les grands chantiers, casque et bottes sont souvent exigés.',
      pros: ['La construction ne s’arrête jamais dans les villes qui grandissent.', 'Un bon maçon gagne plus qu’un manœuvre.', 'On peut devenir chef d’équipe ou prendre ses propres petits contrats.'],
      cons: ['Travail lourd, poussiéreux, chaud — blessures au dos, aux mains et aux yeux fréquentes.', 'Le salaire peut être journalier et s’arrêter quand il pleut ou que le chantier s’arrête.', 'Travailler en hauteur est dangereux sans sécurité.'],
      check: ['Fixez le salaire journalier ou le prix du travail, et quand vous serez payé.', 'Demandez qui fournit les outils et l’équipement de sécurité.', 'Ne travaillez jamais en hauteur sans mesures de sécurité.'],
    },
    pidgin: {
      what: 'Bilda/mason na pesin wey dey build wall, foundation, plaster and small concrete work for haus and site. Day dey start early for site: mix, lay block, measure and finish.',
      skills: 'Mix mortar and concrete, lay block straight and level, read small plan, use trowel, level and string.',
      docs: 'National ID card; for big site dem fit ask helmet and boot.',
      pros: ['Buildin no dey stop for town wey dey grow — work steady when construction busy.', 'Good mason dey earn pass day labourer.', 'You fit grow become foreman or take your own small contract.'],
      cons: ['Heavy, dusty, hot work — back, hand and eye injury dey common.', 'Pay fit be per day and stop when rain fall or site pause.', 'Work for high place dangerous without safety.'],
      check: ['Agree daily pay or price per work, and when dem go pay you.', 'Ask who go provide tools and safety gear.', 'No work for high place without safety measure.'],
    },
  },
  tailor: {
    label: 'Tailor', aliases: ['sewing', 'tailoring', 'tailleur', 'couturier', 'tela'],
    en: {
      what: 'A tailor measures, cuts and sews clothes — dresses, shirts, trousers, traditional wear — and does repairs and adjustments. Most tailors work in a small shop or from home, with busy periods before festivals and school time.',
      skills: 'Measuring, cutting fabric, using a sewing machine, knowing styles and fabrics, finishing neatly (hems, zips, buttons).',
      docs: 'National ID card; photos of clothes you have made are your best proof.',
      pros: ['You can work from home with one machine.', 'Good tailors get repeat customers and referrals.', 'Festival and school seasons bring a lot of work.'],
      cons: ['Sitting long hours and eye strain from fine work.', 'Income is seasonal — quiet months happen.', 'Clients sometimes bring late fabric or change the design mid-way.'],
      check: ['Agree the style, fabric, measurements, price and delivery date before you cut.', 'Take a deposit for the fabric or the work — never sew a full outfit on credit for a stranger.', 'Give the customer a receipt or a written note with the date.'],
    },
    fr: {
      what: 'Le tailleur mesure, coupe et coud des vêtements — robes, chemises, pantalons, tenues traditionnelles — et fait des retouches. La plupart travaillent dans une petite boutique ou à domicile, avec des périodes chargées avant les fêtes et la rentrée.',
      skills: 'Mesurer, couper le tissu, machine à coudre, connaître les modèles et les tissus, finitions soignées (ourlets, fermetures, boutons).',
      docs: 'Carte nationale d’identité ; des photos de vêtements cousus sont votre meilleure preuve.',
      pros: ['On peut travailler à domicile avec une seule machine.', 'Les bons tailleurs ont des clients fidèles et des recommandations.', 'Fêtes et rentrée apportent beaucoup de travail.'],
      cons: ['Longues heures assis et fatigue des yeux pour le travail fin.', 'Revenu saisonnier — des mois calmes arrivent.', 'Les clients apportent parfois le tissu en retard ou changent le modèle en cours.'],
      check: ['Fixez le modèle, le tissu, les mesures, le prix et la date de livraison avant de couper.', 'Prenez un acompte pour le tissu ou le travail — ne cousez jamais une tenue complète à crédit pour un inconnu.', 'Donnez au client un reçu ou une note écrite avec la date.'],
    },
    pidgin: {
      what: 'Tela na pesin wey dey measure, cut and sew cloth — dress, shirt, trouser, traditional wear — and do repair and adjust. Most tela dem dey work for small shop or for haus, with busy time before festival and school time.',
      skills: 'Measure, cut cloth, use sewing machine, know style and cloth, finish neat (hem, zip, button).',
      docs: 'National ID card; photo of cloth wey you don sew na your best proof.',
      pros: ['You fit work for haus with one machine.', 'Good tela get customer wey dey come back and bring others.', 'Festival and school season bring plenty work.'],
      cons: ['Long hour for sit down and eye dey tire for fine work.', 'Moni na per season — quiet month dey happen.', 'Client sometimes bring cloth late or change style for middle.'],
      check: ['Agree style, cloth, measure, price and delivery date before you cut.', 'Take deposit for cloth or work — no sew full cloth on credit for stranger.', 'Give customer receipt or note with date.'],
    },
  },
  electrician: {
    label: 'Electrician', aliases: ['electrical', 'electricien', 'électricien'],
    en: {
      what: 'An electrician installs and repairs wiring, lights, sockets, breakers and small appliances in homes and shops. Work is a mix of new installations and fixing faults — often urgent when the light goes out.',
      skills: 'Wiring and circuits, reading a simple diagram, using a tester, pliers and screwdrivers, knowing how to work safely with live current.',
      docs: 'National ID card; a certificate or proof of training helps a lot for bigger jobs.',
      pros: ['Every house needs electricity work sooner or later.', 'Skilled electricians are trusted and recommended.', 'Emergency call-outs can pay well.'],
      cons: ['Electric shock is a real danger — safety rules are not optional.', 'Work often means climbing, ceilings and tight spaces.', 'Some clients want the cheapest fix, not the safe one — do not accept unsafe work.'],
      check: ['Agree the price and the materials before you start.', 'Never work on live wires without proper tools and switching off the power.', 'Check the poster’s ID and reviews before going to a stranger’s house.'],
    },
    fr: {
      what: 'L’électricien installe et répare câblage, lumières, prises, disjoncteurs et petits appareils dans les maisons et boutiques. C’est un mélange de nouvelles installations et de dépannages — souvent urgents quand la lumière s’en va.',
      skills: 'Câblage et circuits, lire un schéma simple, testeur, pinces et tournevis, savoir travailler en sécurité avec le courant.',
      docs: 'Carte nationale d’identité ; un certificat ou une preuve de formation aide beaucoup pour les gros travaux.',
      pros: ['Chaque maison a besoin de travaux d’électricité tôt ou tard.', 'Les bons électriciens sont recommandés et dignes de confiance.', 'Les dépannages d’urgence peuvent bien payer.'],
      cons: ['Le choc électrique est un vrai danger — les règles de sécurité ne sont pas facultatives.', 'Il faut souvent grimper, passer par les plafonds et les endroits étroits.', 'Certains clients veulent la réparation la moins chère, pas la plus sûre — refusez le travail dangereux.'],
      check: ['Fixez le prix et les matériaux avant de commencer.', 'Ne travaillez jamais sur des fils sous tension sans bons outils et sans couper le courant.', 'Vérifiez la pièce d’identité et les avis de l’annonceur avant d’aller chez un inconnu.'],
    },
    pidgin: {
      what: 'Electrician na pesin wey dey install and repair wire, light, socket, breaker and small machine for haus and shop. Work na mix of new install and fix fault — often urgent when light go off.',
      skills: 'Wire and circuit, read small diagram, use tester, plier and screwdriver, know how to work safe with live current.',
      docs: 'National ID card; certificate or proof of training go help well for big work.',
      pros: ['Every haus go need electricity work one day.', 'Good electrician dem dey trust and recommend.', 'Emergency call fit pay well.'],
      cons: ['Electric shock na real danger — safety rule no be joke.', 'Work often mean climb, ceiling and tight place.', 'Some client want cheapest fix, no be safe one — no accept unsafe work.'],
      check: ['Agree price and material before you start.', 'No work for live wire without correct tools and without off di light.', 'Check poster ID and review before you go stranger haus.'],
    },
  },
  carpenter: {
    label: 'Carpenter', aliases: ['woodwork', 'menuisier', 'kapenta'],
    en: {
      what: 'A carpenter makes and repairs things in wood: doors, windows, beds, tables, chairs, wardrobes and roofing frames. Work is in a small workshop or on site, measuring, cutting, joining and finishing.',
      skills: 'Measuring and cutting wood, using a saw, plane, hammer and chisel, joining and varnishing, reading a simple drawing.',
      docs: 'National ID card; photos of furniture you have made are your best proof.',
      pros: ['Furniture is always needed — new houses mean new beds, doors and tables.', 'You can take orders from home with a small workshop.', 'Good finishing brings repeat customers.'],
      cons: ['Sawdust and noise; cuts and injuries happen without care.', 'Wood prices change, and clients sometimes haggle hard.', 'Big jobs need space and tools you may not have yet.'],
      check: ['Agree the design, wood type, measurements, price and delivery date in writing.', 'Take a deposit for materials before you buy the wood.', 'Show the customer the finished work before final payment.'],
    },
    fr: {
      what: 'Le menuisier fabrique et répare des objets en bois : portes, fenêtres, lits, tables, chaises, armoires et charpentes. Le travail se fait dans un petit atelier ou sur chantier : mesurer, couper, assembler et finir.',
      skills: 'Mesurer et couper le bois, scie, rabot, marteau et ciseau, assemblage et vernissage, lire un dessin simple.',
      docs: 'Carte nationale d’identité ; des photos de meubles fabriqués sont votre meilleure preuve.',
      pros: ['Les meubles sont toujours nécessaires — nouvelle maison veut dire nouveaux lits, portes et tables.', 'On peut prendre des commandes à domicile avec un petit atelier.', 'Une bonne finition amène des clients fidèles.'],
      cons: ['Sciure et bruit ; coupures et blessures sans prudence.', 'Le prix du bois change, et les clients négocient parfois durement.', 'Les gros travaux demandent de la place et des outils qu’on n’a pas toujours.'],
      check: ['Fixez le modèle, le type de bois, les mesures, le prix et la date en écrit.', 'Prenez un acompte pour les matériaux avant d’acheter le bois.', 'Montrez le travail fini au client avant le paiement final.'],
    },
    pidgin: {
      what: 'Kapenta na pesin wey dey make and repair wood tins: door, window, bed, table, chair, wardrobe and roof frame. Work na for small workshop or for site: measure, cut, join and finish.',
      skills: 'Measure and cut wood, use saw, plane, hammer and chisel, join and varnish, read small drawing.',
      docs: 'National ID card; photo of furniture wey you don make na your best proof.',
      pros: ['Furniture always dey needed — new haus mean new bed, door and table.', 'You fit take order for haus with small workshop.', 'Good finishing dey bring customer back.'],
      cons: ['Sawdust and noise; cut and injury fit happen without care.', 'Wood price dey change, and client sometimes dey price hard.', 'Big work need space and tools wey you fit no get yet.'],
      check: ['Agree design, wood type, measure, price and delivery date for writing.', 'Take deposit for material before you buy wood.', 'Show customer di finish work before final pay.'],
    },
  },
  security: {
    label: 'Security Guard', aliases: ['guard', 'watchman', 'gardien', 'securite', 'sécurité', 'sekuriti', 'vigile'],
    en: {
      what: 'A security guard watches a house, shop, office or site day or night: checking who comes in, locking up, patrolling and raising the alarm if something is wrong. Shifts are long, often 12 hours, day or night.',
      skills: 'Staying alert, writing a simple report, knowing the site and its rules, staying calm under pressure, basic first aid helps.',
      docs: 'National ID card and a clean-record check — almost always required for guard work.',
      pros: ['Steady monthly pay when the post is with a company or a serious household.', 'Night shifts sometimes pay more.', 'You learn the area and meet many people.'],
      cons: ['Long, lonely hours, often at night and in the rain.', 'Real danger if thieves come — never face armed people alone.', 'Sleep and family time suffer on night shifts.'],
      check: ['Get the shift hours, pay day and duties in writing before you start.', 'Ask who provides the uniform, torch and phone credit.', 'Never pay money to get a guard job — a real company does not charge you to hire you.'],
    },
    fr: {
      what: 'L’agent de sécurité surveille une maison, une boutique, un bureau ou un chantier, de jour comme de nuit : contrôler les entrées, fermer, patrouiller et alerter si quelque chose ne va pas. Les gardes sont longues, souvent 12 heures, de jour ou de nuit.',
      skills: 'Rester vigilant, écrire un petit rapport, connaître le lieu et ses règles, garder son calme sous pression, les premiers secours aident.',
      docs: 'Carte nationale d’identité et casier judiciaire vierge — presque toujours exigés pour ce travail.',
      pros: ['Salaire mensuel stable quand le poste est avec une entreprise ou un foyer sérieux.', 'Les gardes de nuit paient parfois plus.', 'On apprend le quartier et on rencontre beaucoup de gens.'],
      cons: ['Longues heures solitaires, souvent la nuit et sous la pluie.', 'Vrai danger si des voleurs viennent — ne jamais affronter des gens armés seul.', 'Le sommeil et la vie de famille souffrent avec les nuits.'],
      check: ['Mettez par écrit les heures, le jour de paie et les tâches avant de commencer.', 'Demandez qui fournit l’uniforme, la torche et le crédit téléphonique.', 'Ne payez jamais pour obtenir un poste de gardien — une vraie entreprise ne vous fait pas payer pour vous embaucher.'],
    },
    pidgin: {
      what: 'Sekuriti na pesin wey dey watch haus, shop, office or site for day or night: check who dey enter, lock up, patrol and raise alarm if sometin wrong. Shift long, often 12 hour, day or night.',
      skills: 'Stay alert, write small report, know di place and dia rule, stay calm under pressure, small first aid go help.',
      docs: 'National ID card and clean record — dem almost always dey ask for guard work.',
      pros: ['Steady monthly pay when di post na with company or serious haus.', 'Night shift sometimes dey pay pass.', 'You go learn di area and meet plenty people.'],
      cons: ['Long lonely hour, often for night and for rain.', 'Real danger if thief come — no face armed people alone.', 'Sleep and family time dey suffer for night shift.'],
      check: ['Put shift hour, pay day and duty for writing before you start.', 'Ask who go provide uniform, torch and phone credit.', 'No pay moni to get guard work — real company no dey charge you to hire you.'],
    },
  },
  househelp: {
    label: 'House Help', aliases: ['maid', 'domestic', 'aide', 'menagere', 'ménagère'],
    en: {
      what: 'A house help works in a family home: cleaning, laundry, cooking, looking after children or an elderly person. Some live in the house, others come daily.',
      skills: 'Cleaning and cooking, caring for children, being organised, honest and discreet in someone’s home.',
      docs: 'National ID card; a reference from a previous family is very valuable.',
      pros: ['A good family can become long-term, steady work with food and a room.', 'You learn cooking and home skills you keep for life.', 'Live-in work saves rent.'],
      cons: ['Long days and little rest if the family does not respect hours.', 'Live-in work can feel lonely and far from your own family.', 'Some employers delay pay — agree the pay day in writing.'],
      check: ['Agree hours, days off, pay day and duties in writing before you move in.', 'Keep your ID and phone with you at all times.', 'If an employer takes your ID or refuses to pay, tell someone you trust and report it.'],
    },
    fr: {
      what: 'L’aide-ménagère travaille dans une maison de famille : ménage, lessive, cuisine, garde d’enfants ou d’une personne âgée. Certaines logent sur place, d’autres viennent chaque jour.',
      skills: 'Ménage et cuisine, garde d’enfants, être organisée, honnête et discrète chez quelqu’un.',
      docs: 'Carte nationale d’identité ; une référence d’une ancienne famille est très précieuse.',
      pros: ['Une bonne famille peut devenir un travail stable à long terme, avec nourriture et chambre.', 'On apprend la cuisine et les tâches de la maison pour la vie.', 'Le logement sur place fait économiser le loyer.'],
      cons: ['Journées longues et peu de repos si la famille ne respecte pas les horaires.', 'Vivre sur place peut être solitaire et loin de sa propre famille.', 'Certains employeurs retardent le salaire — fixez le jour de paie par écrit.'],
      check: ['Fixez par écrit les heures, les jours de repos, le jour de paie et les tâches avant d’emménager.', 'Gardez votre pièce d’identité et votre téléphone avec vous en tout temps.', 'Si un employeur prend votre pièce ou refuse de payer, parlez-en à quelqu’un de confiance et signalez-le.'],
    },
    pidgin: {
      what: 'House help na pesin wey dey work for family haus: clean, laundry, cook, look after pikin or old pesin. Some dey live for di haus, others dey come daily.',
      skills: 'Clean and cook, care for pikin, be organised, honest and quiet for somebody haus.',
      docs: 'National ID card; reference from old family dey very useful.',
      pros: ['Good family fit become long steady work with food and room.', 'You go learn cook and haus skill wey you go keep for life.', 'Live-in work dey save rent.'],
      cons: ['Long day and small rest if family no respect hour.', 'Live-in work fit lonely and far from your own family.', 'Some oga dey delay pay — agree pay day for writing.'],
      check: ['Agree hour, off day, pay day and duty for writing before you move in.', 'Keep your ID and phone with you all di time.', 'If oga take your ID or refuse to pay, tell pesin wey you trust and report am.'],
    },
  },
  teacher: {
    label: 'Teacher / Tutor', aliases: ['tutor', 'enseignant', 'techa', 'professeur'],
    en: {
      what: 'A teacher or tutor helps children or adults learn: school subjects, reading, maths, English or French, or exam preparation. It can be in a school, a home, or small holiday classes.',
      skills: 'Knowing the subject well, explaining simply, being patient, preparing simple lessons and exercises.',
      docs: 'National ID card; a certificate or diploma helps a lot, and parents will ask about your schooling.',
      pros: ['Respected work, and parents recommend good teachers.', 'Holiday classes and home lessons add income.', 'You can teach from home with little equipment.'],
      cons: ['Pay can be low or late in small private schools.', 'Preparing lessons takes time beyond the class itself.', 'Some parents expect miracles in one week — be honest about progress.'],
      check: ['Agree the subject, hours, pay and pay day in writing with the parent or school.', 'Meet the parent and the child first before you start.', 'Never pay to get a teaching post — a real school does not charge teachers.'],
    },
    fr: {
      what: 'L’enseignant ou le répétiteur aide les enfants ou les adultes à apprendre : matières scolaires, lecture, maths, anglais ou français, ou préparation aux examens. Cela peut être à l’école, à domicile, ou en petits cours de vacances.',
      skills: 'Bien connaître la matière, expliquer simplement, être patient, préparer des leçons et des exercices simples.',
      docs: 'Carte nationale d’identité ; un certificat ou un diplôme aide beaucoup, et les parents demanderont votre parcours.',
      pros: ['Travail respecté, et les parents recommandent les bons enseignants.', 'Les cours de vacances et à domicile ajoutent un revenu.', 'On peut enseigner depuis chez soi avec peu de matériel.'],
      cons: ['Le salaire peut être bas ou en retard dans les petites écoles privées.', 'Préparer les leçons prend du temps au-delà du cours.', 'Certains parents attendent des miracles en une semaine — soyez honnête sur les progrès.'],
      check: ['Fixez par écrit la matière, les heures, le salaire et le jour de paie avec le parent ou l’école.', 'Rencontrez le parent et l’enfant avant de commencer.', 'Ne payez jamais pour obtenir un poste d’enseignant — une vraie école ne fait pas payer les enseignants.'],
    },
    pidgin: {
      what: 'Techa na pesin wey dey help pikin or adult learn: school subject, read, maths, English or French, or exam prepare. E fit be for school, for haus, or small holiday class.',
      skills: 'Know di subject well, explain simple, get patience, prepare small lesson and exercise.',
      docs: 'National ID card; certificate or diploma go help well, and parent go ask about your school.',
      pros: ['Work wey people respect, and parent dey recommend good techa.', 'Holiday class and home lesson dey add moni.', 'You fit teach for haus with small tins.'],
      cons: ['Pay fit small or late for small private school.', 'Prepare lesson dey take time pass di class itself.', 'Some parent dey expect miracle for one week — talk true about progress.'],
      check: ['Agree subject, hour, pay and pay day for writing with parent or school.', 'Meet parent and pikin first before you start.', 'No pay to get teaching work — real school no dey charge techa.'],
    },
  },
  hairdresser: {
    label: 'Hairdresser / Barber', aliases: ['barber', 'coiffeur', 'coiffeuse', 'salon'],
    en: {
      what: 'A hairdresser or barber cuts, braids, styles and treats hair in a salon or from home. Days are busy before weekends, weddings and festivals.',
      skills: 'Cutting, braiding, weaving, colouring, using clippers and dryers, keeping tools clean, knowing hair types.',
      docs: 'National ID card; photos of hairstyles you have done are your best proof.',
      pros: ['You can start at home with a chair and a few tools.', 'Loyal clients come every week or two.', 'Weddings and festivals bring big days.'],
      cons: ['Long hours standing, and hands get tired.', 'Income drops in quiet weeks.', 'Some clients want a style from a photo that does not suit their hair — be honest.'],
      check: ['Agree the style and price before you start — show the photo and confirm.', 'Keep your tools clean; clients notice.', 'Take a deposit for expensive braids or weaves.'],
    },
    fr: {
      what: 'Le coiffeur ou la coiffeuse coupe, tresse, coiffe et soigne les cheveux dans un salon ou à domicile. Les journées sont chargées avant les week-ends, les mariages et les fêtes.',
      skills: 'Coupe, tresses, tissages, coloration, tondeuse et sèche-cheveux, outils propres, connaître les types de cheveux.',
      docs: 'Carte nationale d’identité ; des photos de coiffures réalisées sont votre meilleure preuve.',
      pros: ['On peut commencer à domicile avec une chaise et quelques outils.', 'Les clients fidèles reviennent chaque semaine ou deux.', 'Mariages et fêtes apportent de grosses journées.'],
      cons: ['Longues heures debout, et les mains se fatiguent.', 'Le revenu baisse les semaines calmes.', 'Certains clients veulent un modèle d’une photo qui ne convient pas à leurs cheveux — soyez honnête.'],
      check: ['Fixez le modèle et le prix avant de commencer — montrez la photo et confirmez.', 'Gardez vos outils propres ; les clients le remarquent.', 'Prenez un acompte pour les tresses ou tissages coûteux.'],
    },
    pidgin: {
      what: 'Hairdresser/barber na pesin wey dey cut, plait, style and treat hair for salon or for haus. Day busy before weekend, wedding and festival.',
      skills: 'Cut, plait, weave, colour, use clipper and dryer, keep tools clean, know hair type.',
      docs: 'National ID card; photo of hairstyle wey you don do na your best proof.',
      pros: ['You fit start for haus with chair and few tools.', 'Loyal client dey come every week or two.', 'Wedding and festival dey bring big day.'],
      cons: ['Long hour for stand, and hand dey tire.', 'Moni dey drop for quiet week.', 'Some client want style from photo wey no fit dia hair — talk true.'],
      check: ['Agree style and price before you start — show photo and confirm.', 'Keep your tools clean; client dey notice.', 'Take deposit for expensive braid or weave.'],
    },
  },
  mechanic: {
    label: 'Mechanic', aliases: ['mecanicien', 'mécanicien'],
    en: {
      what: 'A mechanic repairs cars, motos and small machines: engines, brakes, tyres, oil and electrical faults. Work is in a garage or by the roadside, mostly with your hands and tools.',
      skills: 'Diagnosing a fault, engine and brake work, using spanners, jacks and a tester, knowing common models in town.',
      docs: 'National ID card; proof of training or a boss’s reference helps for garage jobs.',
      pros: ['Every car and moto needs repairs — work never really stops.', 'Good mechanics keep customers for years.', 'You can open your own small garage with time.'],
      cons: ['Oily, heavy work; burns and cuts are common.', 'Some customers bring parts late or refuse to pay for the diagnosis.', 'Big tools are expensive to buy at first.'],
      check: ['Agree the fault, the parts and the price before you start — write it down.', 'Buy parts only with money given for them, or let the customer buy them.', 'Show the old part you replaced before asking for full payment.'],
    },
    fr: {
      what: 'Le mécanicien répare voitures, motos et petites machines : moteurs, freins, pneus, huile et pannes électriques. Le travail se fait dans un garage ou au bord de la route, surtout avec les mains et les outils.',
      skills: 'Diagnostiquer une panne, moteur et freins, clés, cric et testeur, connaître les modèles courants en ville.',
      docs: 'Carte nationale d’identité ; une preuve de formation ou une référence d’un patron aide pour les postes en garage.',
      pros: ['Chaque voiture et moto a besoin de réparations — le travail ne s’arrête jamais vraiment.', 'Les bons mécaniciens gardent leurs clients pendant des années.', 'On peut ouvrir son propre petit garage avec le temps.'],
      cons: ['Travail gras et lourd ; brûlures et coupures fréquentes.', 'Certains clients apportent les pièces en retard ou refusent de payer le diagnostic.', 'Les gros outils coûtent cher au début.'],
      check: ['Fixez la panne, les pièces et le prix avant de commencer — par écrit.', 'N’achetez les pièces qu’avec l’argent donné pour elles, ou laissez le client les acheter.', 'Montrez l’ancienne pièce remplacée avant de demander le paiement complet.'],
    },
    pidgin: {
      what: 'Mechanic na pesin wey dey repair car, moto and small machine: engine, brake, tyre, oil and light fault. Work na for garage or for roadside, mostly with hand and tools.',
      skills: 'Find fault, engine and brake work, use spanner, jack and tester, know common model for town.',
      docs: 'National ID card; proof of training or boss reference go help for garage work.',
      pros: ['Every car and moto need repair — work no dey really stop.', 'Good mechanic dey keep customer for years.', 'You fit open your own small garage with time.'],
      cons: ['Oily heavy work; burn and cut dey common.', 'Some customer bring part late or refuse pay for diagnosis.', 'Big tools dear to buy for start.'],
      check: ['Agree fault, part and price before you start — put am for writing.', 'Buy part only with moni dem give for am, or make customer buy am.', 'Show old part wey you remove before you ask full pay.'],
    },
  },
  vendor: {
    label: 'Vendor / Seller', aliases: ['seller', 'vendeur', 'vendeuse', 'trader', 'market'],
    en: {
      what: 'A vendor buys goods and sells them again: in a market stall, a small shop, or walking with goods. The day is buying early, arranging the stall, calling customers and counting the money.',
      skills: 'Knowing what sells, buying at a good price, keeping simple accounts, talking to customers, keeping goods fresh and clean.',
      docs: 'National ID card; a market-stall paper or shop receipt helps if you rent a place.',
      pros: ['You are your own boss and can start with very little money.', 'Fast cash every day when sales are good.', 'You learn what people in your quarter really need.'],
      cons: ['Some days sales are slow and goods spoil — especially food.', 'Prices of goods change, and transport costs eat the profit.', 'Rain and market days decide a lot.'],
      check: ['Keep a small notebook: what you bought, for how much, what you sold.', 'Never buy goods on credit from someone you do not know.', 'Check the market price the same morning before you fix your price.'],
    },
    fr: {
      what: 'Le vendeur achète des marchandises et les revend : sur un étal au marché, dans une petite boutique, ou en marchant avec ses produits. La journée, c’est acheter tôt, installer l’étal, appeler les clients et compter l’argent.',
      skills: 'Savoir ce qui se vend, acheter au bon prix, tenir des comptes simples, parler aux clients, garder les marchandises fraîches et propres.',
      docs: 'Carte nationale d’identité ; un papier d’étal ou un reçu de boutique aide si vous louez une place.',
      pros: ['On est son propre patron et on peut commencer avec très peu d’argent.', 'De l’argent liquide chaque jour quand les ventes sont bonnes.', 'On apprend ce que les gens du quartier veulent vraiment.'],
      cons: ['Certains jours les ventes sont lentes et les marchandises se gâtent — surtout la nourriture.', 'Les prix changent, et le transport mange le bénéfice.', 'La pluie et les jours de marché décident de beaucoup.'],
      check: ['Tenez un petit cahier : ce que vous avez acheté, à combien, ce que vous avez vendu.', 'N’achetez jamais de marchandises à crédit à quelqu’un que vous ne connaissez pas.', 'Vérifiez le prix du marché le matin même avant de fixer votre prix.'],
    },
    pidgin: {
      what: 'Vendor na pesin wey dey buy goods and sell am again: for market stall, small shop, or waka with goods. Day na buy early, arrange stall, call customer and count moni.',
      skills: 'Know wetin dey sell, buy for good price, keep small book, talk to customer, keep goods fresh and clean.',
      docs: 'National ID card; market stall paper or shop receipt go help if you rent place.',
      pros: ['Na your own boss and you fit start with very small moni.', 'Fast cash every day when sales good.', 'You go learn wetin people for your quarter really need.'],
      cons: ['Some day sales slow and goods dey spoil — especially food.', 'Price of goods dey change, and transport dey chop profit.', 'Rain and market day dey decide plenty.'],
      check: ['Keep small book: wetin you buy, for how much, wetin you sell.', 'No buy goods on credit from pesin wey you no know.', 'Check market price di same morning before you fix your price.'],
    },
  },
  painter: {
    label: 'Painter', aliases: ['painting', 'peintre', 'peinture'],
    en: {
      what: 'A painter paints walls inside and outside houses, shops and offices: preparing the surface, mixing paint, applying coats and finishing neatly. Jobs are usually per house or per room.',
      skills: 'Preparing walls (filling, sanding), mixing and matching colours, using brushes, rollers and sprayers, working on ladders safely.',
      docs: 'National ID card; photos of rooms you have painted are your best proof.',
      pros: ['Every new or old house needs paint sooner or later.', 'Pay is usually per job, so a big house pays well.', 'You can work alone with a small set of tools.'],
      cons: ['Paint fumes and dust; ladders and heights are risky.', 'Clients often change the colour after you started — agree it first.', 'Rain stops outside painting.'],
      check: ['Agree the colour, number of coats, who buys the paint, and the price in writing.', 'Take a deposit for paint before you buy it.', 'Show each room as you finish it, before final payment.'],
    },
    fr: {
      what: 'Le peintre peint les murs à l’intérieur et à l’extérieur des maisons, boutiques et bureaux : préparer la surface, mélanger la peinture, appliquer les couches et finir proprement. Les travaux sont en général par maison ou par pièce.',
      skills: 'Préparer les murs (reboucher, poncer), mélanger et assortir les couleurs, pinceaux, rouleaux et pistolets, travailler sur une échelle en sécurité.',
      docs: 'Carte nationale d’identité ; des photos de pièces peintes sont votre meilleure preuve.',
      pros: ['Chaque maison neuve ou ancienne a besoin de peinture tôt ou tard.', 'Le salaire est en général par travail, donc une grande maison paie bien.', 'On peut travailler seul avec un petit outillage.'],
      cons: ['Vapeurs de peinture et poussière ; échelles et hauteurs risquées.', 'Les clients changent souvent la couleur après le début — fixez-la d’abord.', 'La pluie arrête la peinture extérieure.'],
      check: ['Fixez la couleur, le nombre de couches, qui achète la peinture, et le prix par écrit.', 'Prenez un acompte pour la peinture avant de l’acheter.', 'Montrez chaque pièce en la terminant, avant le paiement final.'],
    },
    pidgin: {
      what: 'Painter na pesin wey dey paint wall inside and outside haus, shop and office: prepare surface, mix paint, put coat and finish neat. Work na mostly per haus or per room.',
      skills: 'Prepare wall (fill, sand), mix and match colour, use brush, roller and spray, work for ladder with care.',
      docs: 'National ID card; photo of room wey you don paint na your best proof.',
      pros: ['Every new or old haus go need paint one day.', 'Pay na mostly per work, so big haus go pay well.', 'You fit work alone with small tools.'],
      cons: ['Paint smell and dust; ladder and high place risky.', 'Client often dey change colour after you don start — agree am first.', 'Rain dey stop outside paint.'],
      check: ['Agree colour, number of coat, who go buy paint, and price for writing.', 'Take deposit for paint before you buy am.', 'Show each room as you finish am, before final pay.'],
    },
  },
  welder: {
    label: 'Welder', aliases: ['welding', 'soudeur', 'soudure'],
    en: {
      what: 'A welder joins metal: gates, windows protectors, beds, chairs, tanks and roofing frames. Work is in a small workshop or on site, cutting, welding and grinding metal.',
      skills: 'Welding (arc), cutting metal, measuring, grinding and finishing, reading a simple drawing, eye and hand protection.',
      docs: 'National ID card; photos of gates and protectors you have made are your best proof.',
      pros: ['Gates, protectors and beds are always in demand for new houses.', 'A good welder is recommended from house to house.', 'You can grow from a small workshop to bigger contracts.'],
      cons: ['Bright light and sparks damage eyes without a proper mask.', 'Burns, cuts and smoke are daily risks.', 'Electricity or gas problems stop the work.'],
      check: ['Agree the design, size, metal type, price and delivery date in writing.', 'Take a deposit for materials before you buy the metal.', 'Never weld without a mask and gloves — even for a "small quick job".'],
    },
    fr: {
      what: 'Le soudeur assemble le métal : portails, grilles de fenêtres, lits, chaises, citernes et charpentes. Le travail se fait dans un petit atelier ou sur chantier : couper, souder et meuler le métal.',
      skills: 'Soudure à l’arc, découpe du métal, mesure, meulage et finition, lecture d’un dessin simple, protection des yeux et des mains.',
      docs: 'Carte nationale d’identité ; des photos de portails et de grilles fabriqués sont votre meilleure preuve.',
      pros: ['Portails, grilles et lits sont toujours demandés pour les nouvelles maisons.', 'Un bon soudeur est recommandé de maison en maison.', 'On peut grandir d’un petit atelier vers de plus gros contrats.'],
      cons: ['La lumière vive et les étincelles abîment les yeux sans masque adapté.', 'Brûlures, coupures et fumée sont des risques quotidiens.', 'Les problèmes d’électricité ou de gaz arrêtent le travail.'],
      check: ['Fixez le modèle, la taille, le type de métal, le prix et la date en écrit.', 'Prenez un acompte pour les matériaux avant d’acheter le métal.', 'Ne soudez jamais sans masque ni gants — même pour un « petit travail rapide ».'],
    },
    pidgin: {
      what: 'Welder na pesin wey dey join metal: gate, window protector, bed, chair, tank and roof frame. Work na for small workshop or for site: cut, weld and grind metal.',
      skills: 'Weld (arc), cut metal, measure, grind and finish, read small drawing, protect eye and hand.',
      docs: 'National ID card; photo of gate and protector wey you don make na your best proof.',
      pros: ['Gate, protector and bed always dey needed for new haus.', 'Good welder dem dey recommend from haus to haus.', 'You fit grow from small workshop go big contract.'],
      cons: ['Bright light and spark fit spoil eye without correct mask.', 'Burn, cut and smoke na daily risk.', 'Light or gas problem dey stop di work.'],
      check: ['Agree design, size, metal type, price and delivery date for writing.', 'Take deposit for material before you buy metal.', 'No weld without mask and glove — even for "small quick work".'],
    },
  },
};

// ---------------------------------------------------------------------------
// HOUSES — what you get, who it suits, advantages, disadvantages,
// what to check before paying.
// ---------------------------------------------------------------------------
const HOUSES = {
  room: {
    label: 'Single room', aliases: ['single room', 'chambre', 'rum', 'one room'],
    en: {
      what: 'One room, usually with a shared toilet, shower and kitchen outside. The cheapest way to live in town — good for one person starting out.',
      suits: 'One person, a student, or a worker who just needs a place to sleep near work.',
      pros: ['Cheapest rent in town, so you can save money.', 'Easy to find in most quarters.', 'Simple to move out when you find better.'],
      cons: ['Little privacy — toilet and kitchen are shared with neighbours.', 'No space for family or many belongings.', 'Noise and quarrels with neighbours happen.'],
      check: ['Check the water (does the tap run?), the light, and the toilet before you pay.', 'Ask who else shares the toilet and kitchen, and how clean they keep them.', 'Ask the advance: how many months, and get a receipt for every payment.'],
    },
    fr: {
      what: 'Une seule pièce, en général avec toilettes, douche et cuisine partagées dehors. Le moyen le moins cher de vivre en ville — bien pour une personne qui commence.',
      suits: 'Une personne seule, un étudiant, ou un travailleur qui a juste besoin d’un endroit pour dormir près du travail.',
      pros: ['Le loyer le moins cher en ville, donc on peut économiser.', 'Facile à trouver dans la plupart des quartiers.', 'Simple à quitter quand on trouve mieux.'],
      cons: ['Peu d’intimité — toilettes et cuisine partagées avec les voisins.', 'Pas de place pour une famille ou beaucoup d’affaires.', 'Bruit et disputes avec les voisins possibles.'],
      check: ['Vérifiez l’eau (le robinet coule-t-il ?), la lumière et les toilettes avant de payer.', 'Demandez qui partage les toilettes et la cuisine, et comment ils les gardent propres.', 'Demandez l’avance : combien de mois, et prenez un reçu pour chaque paiement.'],
    },
    pidgin: {
      what: 'One room, mostly with toilet, shower and kitchen wey everybody dey share for outside. Na di cheapest way to live for town — good for one pesin wey just dey start.',
      suits: 'One pesin, student, or worker wey just need place to sleep near work.',
      pros: ['Cheapest rent for town, so you fit save moni.', 'Easy to find for most quarter.', 'Easy to move comot when you find better.'],
      cons: ['Small privacy — toilet and kitchen na share with neighbour.', 'No space for family or plenty tins.', 'Noise and quarrel with neighbour fit happen.'],
      check: ['Check water (tap dey run?), light, and toilet before you pay.', 'Ask who else dey share toilet and kitchen, and how dem dey keep am clean.', 'Ask advance: how many month, and collect receipt for every pay.'],
    },
  },
  selfcontained: {
    label: 'Self-contained room', aliases: ['self contained', 'self-contained', 'studio'],
    en: {
      what: 'One room with its own toilet and shower inside (sometimes a small kitchen corner). Your own space, no sharing with neighbours.',
      suits: 'One person or a couple who wants privacy without paying for a full apartment.',
      pros: ['Your own toilet and shower — more privacy and hygiene.', 'Still cheaper than an apartment.', 'Good for a couple starting out.'],
      cons: ['One room only — cooking, sleeping and living in the same space.', 'Often small, and can get hot with little air.', 'Water and light bills are often added on top of the rent.'],
      check: ['Check the water pressure, the toilet flush and the light before you pay.', 'Ask if the rent includes water and light, or if you pay separately.', 'Check the door lock and the windows — can you lock up safely at night?'],
    },
    fr: {
      what: 'Une pièce avec ses propres toilettes et douche à l’intérieur (parfois un petit coin cuisine). Votre propre espace, sans partage avec les voisins.',
      suits: 'Une personne seule ou un couple qui veut de l’intimité sans payer un appartement entier.',
      pros: ['Vos propres toilettes et douche — plus d’intimité et d’hygiène.', 'Toujours moins cher qu’un appartement.', 'Bien pour un couple qui commence.'],
      cons: ['Une seule pièce — cuisiner, dormir et vivre au même endroit.', 'Souvent petit, et ça peut chauffer avec peu d’air.', 'Eau et électricité sont souvent en plus du loyer.'],
      check: ['Vérifiez la pression de l’eau, la chasse d’eau et la lumière avant de payer.', 'Demandez si le loyer inclut l’eau et l’électricité, ou si vous payez séparément.', 'Vérifiez la serrure de la porte et les fenêtres — pouvez-vous fermer en sécurité la nuit ?'],
    },
    pidgin: {
      what: 'One room with im own toilet and shower for inside (sometimes small kitchen corner). Your own space, no share with neighbour.',
      suits: 'One pesin or couple wey want privacy without pay full apartment moni.',
      pros: ['Your own toilet and shower — more privacy and clean.', 'Still cheap pass apartment.', 'Good for couple wey just dey start.'],
      cons: ['Na one room only — cook, sleep and live for di same place.', 'Often small, and e fit hot with small air.', 'Water and light bill dem often dey add for top of rent.'],
      check: ['Check water pressure, toilet flush and light before you pay.', 'Ask if rent include water and light, or you go pay separate.', 'Check door lock and window — you fit lock safe for night?'],
    },
  },
  studio: {
    label: 'Studio', aliases: ['studio'],
    en: {
      what: 'A studio is like a self-contained room but usually bigger and better finished: one open living/sleeping space, a separate toilet/shower, and a small kitchen area.',
      suits: 'One person or a couple who wants a modern, private place and can pay a bit more.',
      pros: ['Private, modern, and everything is yours.', 'Good for working from home — one open space.', 'Often in newer buildings with better water and light.'],
      cons: ['Costs more than a single room or self-contained.', 'Still one open space — no separate bedroom.', 'In busy quarters, studios go fast — be ready to decide.'],
      check: ['Check water, light, toilet and the kitchen corner before you pay.', 'Ask exactly what the rent covers (water? light? security?).', 'Visit in the day and, if you can, in the evening — check noise and light.'],
    },
    fr: {
      what: 'Un studio, c’est comme une chambre autonome mais en général plus grand et mieux fini : un espace ouvert salon/chambre, des toilettes/douche séparées, et un petit coin cuisine.',
      suits: 'Une personne seule ou un couple qui veut un endroit moderne et privé et peut payer un peu plus.',
      pros: ['Privé, moderne, et tout est à vous.', 'Bien pour travailler à domicile — un seul espace ouvert.', 'Souvent dans des immeubles récents avec une meilleure eau et lumière.'],
      cons: ['Coûte plus cher qu’une chambre simple ou autonome.', 'Toujours un seul espace ouvert — pas de chambre séparée.', 'Dans les quartiers animés, les studios partent vite — soyez prêt à décider.'],
      check: ['Vérifiez l’eau, la lumière, les toilettes et le coin cuisine avant de payer.', 'Demandez exactement ce que le loyer couvre (eau ? lumière ? sécurité ?).', 'Visitez le jour et, si possible, le soir — vérifiez le bruit et la lumière.'],
    },
    pidgin: {
      what: 'Studio na like self-contained room but mostly big pass and fine pass: one open living/sleeping space, separate toilet/shower, and small kitchen area.',
      suits: 'One pesin or couple wey want modern private place and fit pay small more.',
      pros: ['Private, modern, and everything na your own.', 'Good for work from haus — one open space.', 'Often for new buildin with better water and light.'],
      cons: ['E cost pass single room or self-contained.', 'Still one open space — no separate bedroom.', 'For busy quarter, studio dey go fast — ready to decide.'],
      check: ['Check water, light, toilet and kitchen corner before you pay.', 'Ask exactly wetin rent cover (water? light? security?).', 'Visit for day and, if you fit, for evening — check noise and light.'],
    },
  },
  apartment1: {
    label: '1-bedroom apartment', aliases: ['1 bedroom', '1-bedroom', 'one bedroom', 'appartement 1 chambre'],
    en: {
      what: 'A separate bedroom, a living room, a kitchen and a toilet/shower. A real small home, not just a room.',
      suits: 'A couple, or one person who wants space and can pay apartment rent.',
      pros: ['A real bedroom with a door — real privacy.', 'Room for a small family start, guests, or working from home.', 'Kitchens and toilets are your own.'],
      cons: ['Rent is much higher than a room, plus advance of several months.', 'Water and light bills are usually yours to pay.', 'Fewer 1-bedroom flats exist in some quarters — they go fast.'],
      check: ['Check water, light, toilet, kitchen and all door locks before you pay.', 'Ask the advance and the monthly bills — get the total cost, not just the rent.', 'Ask the landlord’s rules: visitors, noise, animals, and who repairs what.'],
    },
    fr: {
      what: 'Une chambre séparée, un salon, une cuisine et des toilettes/douche. Un vrai petit logement, pas juste une pièce.',
      suits: 'Un couple, ou une personne seule qui veut de l’espace et peut payer un loyer d’appartement.',
      pros: ['Une vraie chambre avec une porte — une vraie intimité.', 'De la place pour un début de famille, des invités, ou travailler à domicile.', 'Cuisine et toilettes sont à vous.'],
      cons: ['Le loyer est bien plus élevé qu’une chambre, plus une avance de plusieurs mois.', 'Les factures d’eau et d’électricité sont en général à vous.', 'Moins d’appartements 1 chambre dans certains quartiers — ils partent vite.'],
      check: ['Vérifiez l’eau, la lumière, les toilettes, la cuisine et toutes les serrures avant de payer.', 'Demandez l’avance et les factures mensuelles — le coût total, pas juste le loyer.', 'Demandez les règles du bailleur : visiteurs, bruit, animaux, et qui répare quoi.'],
    },
    pidgin: {
      what: 'Separate bedroom, living room, kitchen and toilet/shower. Na real small home, no be just room.',
      suits: 'Couple, or one pesin wey want space and fit pay apartment rent.',
      pros: ['Real bedroom with door — real privacy.', 'Space for small family start, visitor, or work from haus.', 'Kitchen and toilet na your own.'],
      cons: ['Rent high pass room well well, plus advance of plenty month.', 'Water and light bill na mostly your own to pay.', '1-bedroom flat no plenty for some quarter — dem dey go fast.'],
      check: ['Check water, light, toilet, kitchen and all door lock before you pay.', 'Ask advance and monthly bill — total cost, no be just rent.', 'Ask landlord rule: visitor, noise, animal, and who go repair wetin.'],
    },
  },
  apartment2: {
    label: '2-bedroom apartment', aliases: ['2 bedroom', '2-bedroom', 'two bedroom', 'appartement 2 chambres'],
    en: {
      what: 'Two separate bedrooms, a living room, a kitchen and one or two toilets/showers. A proper family flat.',
      suits: 'A small family, or two people sharing who each want their own bedroom.',
      pros: ['Space for children, guests, or a home office.', 'Two bedrooms make sharing the rent with someone possible.', 'Usually better finished than single rooms.'],
      cons: ['The rent and the advance are high — budget carefully.', 'Bills (water, light, security) add up.', 'In popular quarters, good 2-bedroom flats are taken quickly.'],
      check: ['Check every room: water, light, toilets, kitchen, windows and locks.', 'Ask the full monthly cost — rent plus water, light and security.', 'Get the advance and the landlord’s rules in writing, with a receipt.'],
    },
    fr: {
      what: 'Deux chambres séparées, un salon, une cuisine et une ou deux toilettes/douches. Un vrai appartement familial.',
      suits: 'Une petite famille, ou deux personnes qui partagent et veulent chacune leur chambre.',
      pros: ['De la place pour les enfants, les invités, ou un bureau à domicile.', 'Deux chambres permettent de partager le loyer avec quelqu’un.', 'En général mieux fini que les chambres simples.'],
      cons: ['Le loyer et l’avance sont élevés — prévoyez le budget.', 'Les factures (eau, lumière, sécurité) s’ajoutent.', 'Dans les quartiers recherchés, les bons 2 pièces partent vite.'],
      check: ['Vérifiez chaque pièce : eau, lumière, toilettes, cuisine, fenêtres et serrures.', 'Demandez le coût mensuel complet — loyer plus eau, lumière et sécurité.', 'Mettez l’avance et les règles du bailleur par écrit, avec un reçu.'],
    },
    pidgin: {
      what: 'Two separate bedroom, living room, kitchen and one or two toilet/shower. Na proper family flat.',
      suits: 'Small family, or two people wey dey share and each want dia own bedroom.',
      pros: ['Space for pikin, visitor, or office for haus.', 'Two bedroom make sharing rent with somebody possible.', 'Mostly fine pass single room.'],
      cons: ['Rent and advance high — budget with care.', 'Bill (water, light, security) dey add up.', 'For popular quarter, good 2-bedroom flat dey go quick.'],
      check: ['Check every room: water, light, toilet, kitchen, window and lock.', 'Ask full monthly cost — rent plus water, light and security.', 'Put advance and landlord rule for writing, with receipt.'],
    },
  },
  familyhouse: {
    label: 'Family house', aliases: ['family house', 'house', 'maison', 'villa', 'duplex', 'haus'],
    en: {
      what: 'A whole house to yourself: several bedrooms, a living room, kitchen, toilets, and usually a yard or veranda. The most space — and the most responsibility.',
      suits: 'A family, or several people sharing who want a full house with a yard.',
      pros: ['The most space and privacy — your own yard, your own rules inside.', 'Room for children to play and for a small business at home.', 'No shared walls with strangers.'],
      cons: ['Highest rent and biggest advance; bills and upkeep are all yours.', 'Security is your job — gates, locks, and who is around at night.', 'Empty rooms still cost money — do not rent bigger than you need.'],
      check: ['Check the roof (does it leak in rain?), water, light, toilets and the road in rainy season.', 'Ask who repairs what — roof, plumbing, gate — and get it in writing.', 'Visit after rain if you can: a flooded yard or road tells you the truth.'],
    },
    fr: {
      what: 'Une maison entière pour vous : plusieurs chambres, un salon, une cuisine, des toilettes, et en général une cour ou une véranda. Le plus d’espace — et le plus de responsabilités.',
      suits: 'Une famille, ou plusieurs personnes qui partagent et veulent une maison entière avec une cour.',
      pros: ['Le plus d’espace et d’intimité — votre propre cour, vos propres règles à l’intérieur.', 'De la place pour que les enfants jouent et pour un petit commerce à domicile.', 'Pas de murs partagés avec des inconnus.'],
      cons: ['Le loyer le plus élevé et la plus grosse avance ; factures et entretien sont à vous.', 'La sécurité, c’est votre affaire — portail, serrures, et qui est autour la nuit.', 'Les pièces vides coûtent quand même — ne louez pas plus grand que nécessaire.'],
      check: ['Vérifiez le toit (fuit-il quand il pleut ?), l’eau, la lumière, les toilettes et la route en saison des pluies.', 'Demandez qui répare quoi — toit, plomberie, portail — et mettez-le par écrit.', 'Visitez après la pluie si possible : une cour ou une route inondée dit la vérité.'],
    },
    pidgin: {
      what: 'Whole haus for yourself: plenty bedroom, living room, kitchen, toilet, and mostly yard or veranda. Na di most space — and di most work.',
      suits: 'Family, or plenty people wey dey share and want full haus with yard.',
      pros: ['Most space and privacy — your own yard, your own rule inside.', 'Space for pikin to play and for small business for haus.', 'No share wall with stranger.'],
      cons: ['Highest rent and biggest advance; bill and repair na all your own.', 'Security na your work — gate, lock, and who dey around for night.', 'Empty room still dey cost moni — no rent big pass wetin you need.'],
      check: ['Check roof (e dey leak for rain?), water, light, toilet and road for rainy season.', 'Ask who go repair wetin — roof, pipe, gate — and put am for writing.', 'Visit after rain if you fit: flood yard or road go tell you true.'],
    },
  },
  sharedhouse: {
    label: 'Shared house', aliases: ['shared', 'colocation', 'share', 'roommate'],
    en: {
      what: 'You rent one room in a house or flat shared with other tenants, sharing the kitchen, toilet and living room. Cheaper than your own flat, more social than a single room.',
      suits: 'Students and young workers who want cheap rent and company.',
      pros: ['Much cheaper than renting alone.', 'You share bills (water, light, internet) with the others.', 'Good for newcomers — housemates can show you the quarter.'],
      cons: ['You share everything — cleaning, noise and quarrels are common.', 'Your housemates’ habits affect your sleep and your things.', 'If one person leaves, the bills jump for the rest.'],
      check: ['Meet the housemates before you pay — you will live with them.', 'Agree who cleans what, quiet hours, visitors and how bills are split — in writing.', 'Ask the landlord: are you on the agreement, or just the main tenant’s guest?'],
    },
    fr: {
      what: 'Vous louez une chambre dans une maison ou un appartement partagé avec d’autres locataires, en partageant cuisine, toilettes et salon. Moins cher que votre propre appartement, plus social qu’une chambre simple.',
      suits: 'Étudiants et jeunes travailleurs qui veulent un loyer pas cher et de la compagnie.',
      pros: ['Beaucoup moins cher que de louer seul.', 'On partage les factures (eau, lumière, internet) avec les autres.', 'Bien pour les nouveaux — les colocataires peuvent vous montrer le quartier.'],
      cons: ['On partage tout — ménage, bruit et disputes sont fréquents.', 'Les habitudes de vos colocataires affectent votre sommeil et vos affaires.', 'Si une personne part, les factures augmentent pour les autres.'],
      check: ['Rencontrez les colocataires avant de payer — vous vivrez avec eux.', 'Fixez qui nettoie quoi, les heures calmes, les visiteurs et le partage des factures — par écrit.', 'Demandez au bailleur : êtes-vous sur le contrat, ou juste l’invité du locataire principal ?'],
    },
    pidgin: {
      what: 'You rent one room for haus or flat wey you dey share with other tenant, share kitchen, toilet and living room. Cheap pass your own flat, more social pass single room.',
      suits: 'Student and young worker wey want cheap rent and company.',
      pros: ['Cheap well well pass rent alone.', 'You dey share bill (water, light, internet) with others.', 'Good for newcomer — housemate fit show you di quarter.'],
      cons: ['You dey share everything — cleaning, noise and quarrel dey common.', 'Your housemate habit go affect your sleep and your tins.', 'If one pesin comot, bill go jump for di rest.'],
      check: ['Meet housemate before you pay — na dem you go live with.', 'Agree who go clean wetin, quiet hour, visitor and how bill go share — for writing.', 'Ask landlord: your name dey for agreement, or you na just main tenant guest?'],
    },
  },
};

// ---------------------------------------------------------------------------
// LOCATIONS — general guidance about an area: what it is known for, who
// lives/works there, transport, advantages, disadvantages. NOT a guarantee
// about any specific street or house.
// ---------------------------------------------------------------------------
const LOCATIONS = {
  douala: {
    label: 'Douala', aliases: ['douala'],
    en: {
      what: 'Douala is Cameroon’s biggest city and its economic capital — the port, the markets, the companies and most of the jobs. It is busy, hot and humid, and it never really sleeps.',
      pros: ['The most jobs and the most houses to choose from in Cameroon.', 'Big markets (Marché Central, Ndokoti) and transport to everywhere.', 'Many quarters to choose from, cheap and expensive.'],
      cons: ['Traffic is heavy and floods happen in the rainy season in low areas.', 'Rents in popular quarters (Akwa, Bonanjo) are high.', 'It is hot, humid and noisy — and some quarters are not safe late at night.'],
      check: ['Check the road to the house in the rainy season — can a taxi or bike reach it?', 'Ask neighbours about water, light and security before you pay.', 'This is general guidance about Douala, not a promise about one street or house.'],
    },
    fr: {
      what: 'Douala est la plus grande ville du Cameroun et sa capitale économique — le port, les marchés, les entreprises et la plupart des emplois. Elle est animée, chaude et humide, et ne dort jamais vraiment.',
      pros: ['Le plus d’emplois et le plus de logements au Cameroun.', 'De grands marchés (Marché Central, Ndokoti) et des transports partout.', 'Beaucoup de quartiers au choix, bon marché ou chers.'],
      cons: ['La circulation est dense et les inondations arrivent en saison des pluies dans les zones basses.', 'Les loyers dans les quartiers recherchés (Akwa, Bonanjo) sont élevés.', 'Il fait chaud, humide et bruyant — et certains quartiers ne sont pas sûrs tard le soir.'],
      check: ['Vérifiez la route vers la maison en saison des pluies — un taxi ou une moto peut-il y arriver ?', 'Demandez aux voisins pour l’eau, la lumière et la sécurité avant de payer.', 'Ceci est une orientation générale sur Douala, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Douala na Cameroon biggest city and money capital — port, market, company and most of di work. E busy, hot and wet, and e no really dey sleep.',
      pros: ['Most work and most haus to choose for Cameroon.', 'Big market (Marché Central, Ndokoti) and transport go everywhere.', 'Plenty quarter to choose, cheap and dear.'],
      cons: ['Traffic heavy and flood dey happen for rainy season for low place.', 'Rent for popular quarter (Akwa, Bonanjo) high.', 'E hot, wet and noisy — and some quarter no safe for late night.'],
      check: ['Check road go di haus for rainy season — taxi or bike fit reach?', 'Ask neighbour about water, light and security before you pay.', 'Na general talk about Douala, no be promise about one street or haus.'],
    },
  },
  yaounde: {
    label: 'Yaoundé', aliases: ['yaounde', 'yaoundé'],
    en: {
      what: 'Yaoundé is the capital city — government offices, ministries, universities and many schools. It sits on hills, so some quarters are steep, and the air is cooler than Douala.',
      pros: ['Many government, school and office jobs.', 'Cooler air and green hills; several calm residential quarters.', 'Good for students — many schools and universities.'],
      cons: ['Fewer factories and port jobs than Douala.', 'Hills make some quarters hard to reach, especially in rain.', 'Rents in Bastos and other fine quarters are high.'],
      check: ['Check the hill road in the rain — can a taxi climb it?', 'Ask about water and light, which can cut in some quarters.', 'This is general guidance about Yaoundé, not a promise about one street or house.'],
    },
    fr: {
      what: 'Yaoundé est la capitale — bureaux du gouvernement, ministères, universités et beaucoup d’écoles. Elle est construite sur des collines, donc certains quartiers sont en pente, et l’air est plus frais qu’à Douala.',
      pros: ['Beaucoup d’emplois dans l’administration, les écoles et les bureaux.', 'Air plus frais et collines vertes ; plusieurs quartiers résidentiels calmes.', 'Bien pour les étudiants — beaucoup d’écoles et d’universités.'],
      cons: ['Moins d’usines et d’emplois portuaires qu’à Douala.', 'Les collines rendent certains quartiers difficiles d’accès, surtout sous la pluie.', 'Les loyers à Bastos et dans d’autres beaux quartiers sont élevés.'],
      check: ['Vérifiez la route en pente sous la pluie — un taxi peut-il monter ?', 'Renseignez-vous sur l’eau et la lumière, qui peuvent couper dans certains quartiers.', 'Ceci est une orientation générale sur Yaoundé, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Yaoundé na di capital city — government office, ministry, university and plenty school. E dey for hill, so some quarter steep, and air cool pass Douala.',
      pros: ['Plenty government, school and office work.', 'Cool air and green hill; plenty calm quarter to live.', 'Good for student — plenty school and university.'],
      cons: ['Factory and port work small pass Douala.', 'Hill dey make some quarter hard to reach, especially for rain.', 'Rent for Bastos and other fine quarter high.'],
      check: ['Check hill road for rain — taxi fit climb am?', 'Ask about water and light, wey fit cut for some quarter.', 'Na general talk about Yaoundé, no be promise about one street or haus.'],
    },
  },
  bonaberi: {
    label: 'Bonabéri, Douala', aliases: ['bonaberi', 'bonabéri'],
    en: {
      what: 'Bonabéri is the big quarter across the Wouri bridge, on the west side of Douala. It is a mix of homes, markets, workshops and small factories, and it is growing fast.',
      pros: ['Rents are often cheaper than Akwa or Bonanjo.', 'Markets, workshops and small businesses give work close to home.', 'A lively quarter with everything you need day to day.'],
      cons: ['The bridge traffic into central Douala can be very slow at rush hour.', 'Some streets flood in heavy rain.', 'Some areas are far from the town centre — check the transport.'],
      check: ['Cross the bridge at rush hour once, before you decide — time it.', 'Check the street in the rain and ask neighbours about flooding.', 'This is general guidance about Bonabéri, not a promise about one street or house.'],
    },
    fr: {
      what: 'Bonabéri est le grand quartier de l’autre côté du pont du Wouri, à l’ouest de Douala. C’est un mélange de maisons, de marchés, d’ateliers et de petites usines, et il grandit vite.',
      pros: ['Les loyers sont souvent moins chers qu’à Akwa ou Bonanjo.', 'Marchés, ateliers et petits commerces donnent du travail près de chez soi.', 'Un quartier animé avec tout ce qu’il faut au quotidien.'],
      cons: ['La circulation sur le pont vers le centre de Douala peut être très lente aux heures de pointe.', 'Certaines rues sont inondées sous les fortes pluies.', 'Certains endroits sont loin du centre-ville — vérifiez les transports.'],
      check: ['Traversez le pont une fois aux heures de pointe, avant de décider — chronométrez.', 'Vérifiez la rue sous la pluie et demandez aux voisins pour les inondations.', 'Ceci est une orientation générale sur Bonabéri, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Bonabéri na big quarter for di other side of Wouri bridge, for west side of Douala. E mix haus, market, workshop and small factory, and e dey grow fast.',
      pros: ['Rent often cheap pass Akwa or Bonanjo.', 'Market, workshop and small business dey give work near haus.', 'Lively quarter with everything you need daily.'],
      cons: ['Bridge traffic go central Douala fit very slow for rush hour.', 'Some street dey flood for heavy rain.', 'Some area far from town centre — check transport.'],
      check: ['Cross bridge for rush hour once, before you decide — time am.', 'Check street for rain and ask neighbour about flood.', 'Na general talk about Bonabéri, no be promise about one street or haus.'],
    },
  },
  akwa: {
    label: 'Akwa, Douala', aliases: ['akwa'],
    en: {
      what: 'Akwa is the busy commercial heart of Douala — shops, offices, banks, restaurants and the main market streets. It is where business happens, day and night.',
      pros: ['The most shops, offices and customers in Douala — great for work and selling.', 'Transport goes everywhere from Akwa.', 'Everything is close: banks, markets, hospitals.'],
      cons: ['Rents are among the highest in Douala.', 'Traffic, noise and crowds all day — it is never quiet.', 'Parking and space are tight; houses here are mostly apartments.'],
      check: ['Visit at night too — Akwa is busy late, and noise is real.', 'Check water and light in the building, and who manages it.', 'This is general guidance about Akwa, not a promise about one street or house.'],
    },
    fr: {
      what: 'Akwa est le cœur commercial animé de Douala — boutiques, bureaux, banques, restaurants et les grandes rues du marché. C’est là que les affaires se font, jour et nuit.',
      pros: ['Le plus de boutiques, de bureaux et de clients à Douala — idéal pour travailler et vendre.', 'Les transports partent partout depuis Akwa.', 'Tout est proche : banques, marchés, hôpitaux.'],
      cons: ['Les loyers sont parmi les plus élevés de Douala.', 'Circulation, bruit et foule toute la journée — jamais calme.', 'Stationnement et espace limités ; les logements ici sont surtout des appartements.'],
      check: ['Visitez aussi la nuit — Akwa est animé tard, et le bruit est réel.', 'Vérifiez l’eau et la lumière dans l’immeuble, et qui le gère.', 'Ceci est une orientation générale sur Akwa, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Akwa na busy business heart of Douala — shop, office, bank, restaurant and main market street. Na where business dey happen, day and night.',
      pros: ['Most shop, office and customer for Douala — great for work and sell.', 'Transport dey go everywhere from Akwa.', 'Everything near: bank, market, hospital.'],
      cons: ['Rent na among di highest for Douala.', 'Traffic, noise and crowd all day — e no dey ever quiet.', 'Parking and space tight; haus for here mostly apartment.'],
      check: ['Visit for night too — Akwa busy late, and noise na real.', 'Check water and light for di buildin, and who dey manage am.', 'Na general talk about Akwa, no be promise about one street or haus.'],
    },
  },
  bonanjo: {
    label: 'Bonanjo, Douala', aliases: ['bonanjo'],
    en: {
      what: 'Bonanjo is the administrative quarter of Douala — government offices, company headquarters and fine houses, by the river. Calm, clean and expensive.',
      pros: ['Calm, clean streets and good security.', 'Close to offices and company jobs.', 'Good roads and services.'],
      cons: ['Among the most expensive rents in Douala.', 'Few cheap rooms — mostly offices and fine houses.', 'Quiet at night, with fewer shops open late.'],
      check: ['Check the rent and advance carefully — Bonanjo is pricey.', 'Ask who manages the building and what the charges cover.', 'This is general guidance about Bonanjo, not a promise about one street or house.'],
    },
    fr: {
      what: 'Bonanjo est le quartier administratif de Douala — bureaux du gouvernement, sièges d’entreprises et belles maisons, au bord du fleuve. Calme, propre et cher.',
      pros: ['Rues calmes, propres et bonne sécurité.', 'Proche des bureaux et des emplois en entreprise.', 'Bonnes routes et bons services.'],
      cons: ['Parmi les loyers les plus chers de Douala.', 'Peu de chambres bon marché — surtout des bureaux et de belles maisons.', 'Calme la nuit, avec moins de boutiques ouvertes tard.'],
      check: ['Vérifiez bien le loyer et l’avance — Bonanjo est cher.', 'Demandez qui gère l’immeuble et ce que les charges couvrent.', 'Ceci est une orientation générale sur Bonanjo, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Bonanjo na government quarter of Douala — government office, company head office and fine haus, near river. Calm, clean and dear.',
      pros: ['Calm, clean street and good security.', 'Near office and company work.', 'Good road and service.'],
      cons: ['Among di most dear rent for Douala.', 'Few cheap room — mostly office and fine haus.', 'Quiet for night, with few shop open late.'],
      check: ['Check rent and advance well well — Bonanjo dear.', 'Ask who dey manage di buildin and wetin charge cover.', 'Na general talk about Bonanjo, no be promise about one street or haus.'],
    },
  },
  deido: {
    label: 'Deïdo, Douala', aliases: ['deido', 'deïdo'],
    en: {
      what: 'Deïdo is a big, popular, lively quarter of Douala — markets, workshops, churches and many homes. It is one of the places most Douala people know well.',
      pros: ['Lively and central, with markets and work nearby.', 'Many rooms and houses at mixed prices.', 'Transport is easy to most parts of Douala.'],
      cons: ['Very busy and noisy, especially around the market.', 'Some streets flood in heavy rain.', 'Traffic can be slow at peak hours.'],
      check: ['Check the street in the rain and ask neighbours about water and flooding.', 'Visit in the evening to judge noise and security.', 'This is general guidance about Deïdo, not a promise about one street or house.'],
    },
    fr: {
      what: 'Deïdo est un grand quartier populaire et animé de Douala — marchés, ateliers, églises et beaucoup de maisons. C’est l’un des endroits que la plupart des gens de Douala connaissent bien.',
      pros: ['Animé et central, avec marchés et travail à proximité.', 'Beaucoup de chambres et de maisons à des prix variés.', 'Transports faciles vers la plupart des quartiers de Douala.'],
      cons: ['Très animé et bruyant, surtout autour du marché.', 'Certaines rues sont inondées sous les fortes pluies.', 'La circulation peut être lente aux heures de pointe.'],
      check: ['Vérifiez la rue sous la pluie et demandez aux voisins pour l’eau et les inondations.', 'Visitez le soir pour juger le bruit et la sécurité.', 'Ceci est une orientation générale sur Deïdo, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Deïdo na big popular lively quarter of Douala — market, workshop, church and plenty haus. Na one of di place wey most Douala people know well.',
      pros: ['Lively and central, with market and work near.', 'Plenty room and haus for mix price.', 'Transport easy go most part of Douala.'],
      cons: ['Very busy and noisy, especially around market.', 'Some street dey flood for heavy rain.', 'Traffic fit slow for peak hour.'],
      check: ['Check street for rain and ask neighbour about water and flood.', 'Visit for evening to judge noise and security.', 'Na general talk about Deïdo, no be promise about one street or haus.'],
    },
  },
  bepanda: {
    label: 'Bépanda, Douala', aliases: ['bepanda', 'bépanda'],
    en: {
      what: 'Bépanda is a residential quarter of Douala, known for its market and its stadium, with many family houses and rooms.',
      pros: ['Family quarter with houses, schools and a big market.', 'Rents are more affordable than the centre.', 'Lively, with everything for daily life nearby.'],
      cons: ['Busy market days bring crowds and traffic.', 'Some streets are rough in the rainy season.', 'Water and light can be irregular in places.'],
      check: ['Ask neighbours about water, light and the road in the rain.', 'Visit on a market day and on a quiet day, to see both sides.', 'This is general guidance about Bépanda, not a promise about one street or house.'],
    },
    fr: {
      what: 'Bépanda est un quartier résidentiel de Douala, connu pour son marché et son stade, avec beaucoup de maisons familiales et de chambres.',
      pros: ['Quartier familial avec maisons, écoles et un grand marché.', 'Les loyers sont plus abordables que le centre.', 'Animé, avec tout ce qu’il faut au quotidien à proximité.'],
      cons: ['Les jours de marché apportent foule et circulation.', 'Certaines rues sont difficiles en saison des pluies.', 'L’eau et la lumière peuvent être irrégulières par endroits.'],
      check: ['Demandez aux voisins pour l’eau, la lumière et la route sous la pluie.', 'Visitez un jour de marché et un jour calme, pour voir les deux côtés.', 'Ceci est une orientation générale sur Bépanda, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Bépanda na residential quarter of Douala, wey people know for market and stadium, with plenty family haus and room.',
      pros: ['Family quarter with haus, school and big market.', 'Rent cheap pass centre.', 'Lively, with everything for daily life near.'],
      cons: ['Market day dey bring crowd and traffic.', 'Some street rough for rainy season.', 'Water and light fit dey cut for some place.'],
      check: ['Ask neighbour about water, light and road for rain.', 'Visit for market day and for quiet day, to see both side.', 'Na general talk about Bépanda, no be promise about one street or haus.'],
    },
  },
  ndokoti: {
    label: 'Ndokoti, Douala', aliases: ['ndokoti'],
    en: {
      what: 'Ndokoti is a major junction and market area in Douala — buses and taxis to everywhere in Cameroon leave from here, and the market never really closes.',
      pros: ['The best transport hub in Douala — you can reach any town from here.', 'Huge market for buying and selling.', 'Plenty of small jobs around the market and the station.'],
      cons: ['Very crowded, noisy and chaotic — not a quiet place to live.', 'Pickpockets and scams are common in crowds — stay alert.', 'Traffic around the junction is heavy all day.'],
      check: ['If you live here, check security and noise at night first.', 'Keep your phone and money safe in the crowd.', 'This is general guidance about Ndokoti, not a promise about one street or house.'],
    },
    fr: {
      what: 'Ndokoti est un grand carrefour et une zone de marché à Douala — bus et taxis vers tout le Cameroun partent d’ici, et le marché ne ferme jamais vraiment.',
      pros: ['Le meilleur carrefour de transport de Douala — on peut rejoindre n’importe quelle ville d’ici.', 'Un immense marché pour acheter et vendre.', 'Beaucoup de petits emplois autour du marché et de la gare.'],
      cons: ['Très bondé, bruyant et chaotique — pas un endroit calme pour vivre.', 'Pickpockets et arnaques sont fréquents dans la foule — restez vigilant.', 'La circulation autour du carrefour est dense toute la journée.'],
      check: ['Si vous vivez ici, vérifiez d’abord la sécurité et le bruit la nuit.', 'Gardez votre téléphone et votre argent en sécurité dans la foule.', 'Ceci est une orientation générale sur Ndokoti, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Ndokoti na big junction and market area for Douala — bus and taxi go everywhere for Cameroon dey leave from here, and market no really dey close.',
      pros: ['Best transport place for Douala — you fit reach any town from here.', 'Big market for buy and sell.', 'Plenty small work around market and station.'],
      cons: ['Very crowd, noisy and anyhow — no be quiet place to live.', 'Pickpocket and scam dey common for crowd — stay sharp.', 'Traffic around junction heavy all day.'],
      check: ['If you live here, check security and noise for night first.', 'Keep your phone and moni safe for crowd.', 'Na general talk about Ndokoti, no be promise about one street or haus.'],
    },
  },
  makepe: {
    label: 'Makepe, Douala', aliases: ['makepe', 'makepè'],
    en: {
      what: 'Makepe is a growing residential quarter in Douala, popular with families and young workers — houses, small shops and schools, a little calmer than the centre.',
      pros: ['Calmer than Akwa or Deïdo, with family houses.', 'Rents are more reasonable than the centre.', 'Schools and small shops nearby.'],
      cons: ['Further from the centre — transport costs add up.', 'Some streets are still rough or dusty.', 'Fewer big markets nearby.'],
      check: ['Check the transport to your work — time it at rush hour.', 'Ask neighbours about water and light.', 'This is general guidance about Makepe, not a promise about one street or house.'],
    },
    fr: {
      what: 'Makepe est un quartier résidentiel en croissance à Douala, apprécié des familles et des jeunes travailleurs — maisons, petites boutiques et écoles, un peu plus calme que le centre.',
      pros: ['Plus calme qu’Akwa ou Deïdo, avec des maisons familiales.', 'Les loyers sont plus raisonnables que le centre.', 'Écoles et petites boutiques à proximité.'],
      cons: ['Plus loin du centre — les frais de transport s’ajoutent.', 'Certaines rues sont encore difficiles ou poussiéreuses.', 'Moins de grands marchés à proximité.'],
      check: ['Vérifiez le transport vers votre travail — chronométrez aux heures de pointe.', 'Demandez aux voisins pour l’eau et la lumière.', 'Ceci est une orientation générale sur Makepe, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Makepe na growing residential quarter for Douala, wey family and young worker like — haus, small shop and school, small calm pass centre.',
      pros: ['Calm pass Akwa or Deïdo, with family haus.', 'Rent reasonable pass centre.', 'School and small shop near.'],
      cons: ['Far from centre — transport moni go add up.', 'Some street still rough or dusty.', 'Few big market near.'],
      check: ['Check transport go your work — time am for rush hour.', 'Ask neighbour about water and light.', 'Na general talk about Makepe, no be promise about one street or haus.'],
    },
  },
  logbaba: {
    label: 'Logbaba, Douala', aliases: ['logbaba'],
    en: {
      what: 'Logbaba is a residential and industrial area in Douala, with factories, warehouses and family houses mixed together.',
      pros: ['Factory and warehouse jobs nearby.', 'Rents are affordable.', 'Good for workers who want to live near industrial work.'],
      cons: ['Industrial noise and trucks in some streets.', 'Some areas feel far from shops and markets.', 'Roads can be rough in the rainy season.'],
      check: ['Check noise and truck traffic in the street before you pay.', 'Ask neighbours about water, light and flooding.', 'This is general guidance about Logbaba, not a promise about one street or house.'],
    },
    fr: {
      what: 'Logbaba est une zone résidentielle et industrielle de Douala, avec usines, entrepôts et maisons familiales mélangés.',
      pros: ['Emplois d’usine et d’entrepôt à proximité.', 'Loyers abordables.', 'Bien pour les travailleurs qui veulent vivre près du travail industriel.'],
      cons: ['Bruit industriel et camions dans certaines rues.', 'Certains endroits semblent loin des boutiques et des marchés.', 'Les routes peuvent être difficiles en saison des pluies.'],
      check: ['Vérifiez le bruit et la circulation des camions dans la rue avant de payer.', 'Demandez aux voisins pour l’eau, la lumière et les inondations.', 'Ceci est une orientation générale sur Logbaba, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Logbaba na residential and factory area for Douala, with factory, warehouse and family haus mix together.',
      pros: ['Factory and warehouse work near.', 'Rent cheap.', 'Good for worker wey want live near factory work.'],
      cons: ['Factory noise and truck for some street.', 'Some area far from shop and market.', 'Road fit rough for rainy season.'],
      check: ['Check noise and truck for street before you pay.', 'Ask neighbour about water, light and flood.', 'Na general talk about Logbaba, no be promise about one street or haus.'],
    },
  },
  bastos: {
    label: 'Bastos, Yaoundé', aliases: ['bastos'],
    en: {
      what: 'Bastos is the fine, calm residential quarter of Yaoundé — embassies, big houses, good roads and green streets. One of the most expensive places to live in the capital.',
      pros: ['Calm, clean and secure — good roads and services.', 'Fine houses with gardens.', 'Close to ministries and offices.'],
      cons: ['Among the highest rents in Yaoundé.', 'Few cheap rooms or small houses.', 'Quiet — fewer shops and street life.'],
      check: ['Check the rent and charges carefully — Bastos is pricey.', 'Ask what the rent covers (water, light, security, garden?).', 'This is general guidance about Bastos, not a promise about one street or house.'],
    },
    fr: {
      what: 'Bastos est le beau quartier résidentiel calme de Yaoundé — ambassades, grandes maisons, bonnes routes et rues vertes. L’un des endroits les plus chers de la capitale.',
      pros: ['Calme, propre et sécurisé — bonnes routes et bons services.', 'Belles maisons avec jardins.', 'Proche des ministères et des bureaux.'],
      cons: ['Parmi les loyers les plus élevés de Yaoundé.', 'Peu de chambres bon marché ou de petites maisons.', 'Calme — moins de boutiques et de vie de rue.'],
      check: ['Vérifiez bien le loyer et les charges — Bastos est cher.', 'Demandez ce que le loyer couvre (eau, lumière, sécurité, jardin ?).', 'Ceci est une orientation générale sur Bastos, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Bastos na fine calm residential quarter of Yaoundé — embassy, big haus, good road and green street. Na one of di most dear place to live for capital.',
      pros: ['Calm, clean and secure — good road and service.', 'Fine haus with garden.', 'Near ministry and office.'],
      cons: ['Among di highest rent for Yaoundé.', 'Few cheap room or small haus.', 'Quiet — few shop and street life.'],
      check: ['Check rent and charge well well — Bastos dear.', 'Ask wetin rent cover (water, light, security, garden?).', 'Na general talk about Bastos, no be promise about one street or haus.'],
    },
  },
  mvogmbi: {
    label: 'Mvog-Mbi, Yaoundé', aliases: ['mvogmbi', 'mvog-mbi'],
    en: {
      what: 'Mvog-Mbi is a busy commercial quarter of Yaoundé, known for its big market — one of the largest in the city — and for small shops and workshops.',
      pros: ['A huge market for buying and selling.', 'Plenty of small jobs and trade.', 'Central and easy to reach.'],
      cons: ['Very busy, noisy and crowded around the market.', 'Traffic is heavy.', 'Rents near the market can be high for what you get.'],
      check: ['Visit at night to judge noise and security.', 'Ask neighbours about water and light.', 'This is general guidance about Mvog-Mbi, not a promise about one street or house.'],
    },
    fr: {
      what: 'Mvog-Mbi est un quartier commerçant animé de Yaoundé, connu pour son grand marché — l’un des plus grands de la ville — et pour ses petites boutiques et ateliers.',
      pros: ['Un immense marché pour acheter et vendre.', 'Beaucoup de petits emplois et de commerce.', 'Central et facile d’accès.'],
      cons: ['Très animé, bruyant et bondé autour du marché.', 'La circulation est dense.', 'Les loyers près du marché peuvent être élevés pour ce qu’on y trouve.'],
      check: ['Visitez la nuit pour juger le bruit et la sécurité.', 'Demandez aux voisins pour l’eau et la lumière.', 'Ceci est une orientation générale sur Mvog-Mbi, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Mvog-Mbi na busy market quarter of Yaoundé, wey people know for big market — one of di biggest for city — and for small shop and workshop.',
      pros: ['Big market for buy and sell.', 'Plenty small work and trade.', 'Central and easy to reach.'],
      cons: ['Very busy, noisy and crowd around market.', 'Traffic heavy.', 'Rent near market fit high for wetin you get.'],
      check: ['Visit for night to judge noise and security.', 'Ask neighbour about water and light.', 'Na general talk about Mvog-Mbi, no be promise about one street or haus.'],
    },
  },
  mendong: {
    label: 'Mendong, Yaoundé', aliases: ['mendong'],
    en: {
      what: 'Mendong is a growing residential quarter of Yaoundé, popular with families — houses, schools and small shops, on the edge of the city.',
      pros: ['Family quarter with houses and schools.', 'Rents are more affordable than the centre.', 'Calmer than the busy market quarters.'],
      cons: ['Further from the centre — transport costs add up.', 'Some roads are rough in the rainy season.', 'Fewer big markets nearby.'],
      check: ['Check transport to your work or school — time it.', 'Ask neighbours about water, light and the road in the rain.', 'This is general guidance about Mendong, not a promise about one street or house.'],
    },
    fr: {
      what: 'Mendong est un quartier résidentiel en croissance à Yaoundé, apprécié des familles — maisons, écoles et petites boutiques, aux abords de la ville.',
      pros: ['Quartier familial avec maisons et écoles.', 'Les loyers sont plus abordables que le centre.', 'Plus calme que les quartiers de marché animés.'],
      cons: ['Plus loin du centre — les frais de transport s’ajoutent.', 'Certaines routes sont difficiles en saison des pluies.', 'Moins de grands marchés à proximité.'],
      check: ['Vérifiez le transport vers votre travail ou votre école — chronométrez.', 'Demandez aux voisins pour l’eau, la lumière et la route sous la pluie.', 'Ceci est une orientation générale sur Mendong, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Mendong na growing residential quarter of Yaoundé, wey family like — haus, school and small shop, for edge of city.',
      pros: ['Family quarter with haus and school.', 'Rent cheap pass centre.', 'Calm pass busy market quarter.'],
      cons: ['Far from centre — transport moni go add up.', 'Some road rough for rainy season.', 'Few big market near.'],
      check: ['Check transport go your work or school — time am.', 'Ask neighbour about water, light and road for rain.', 'Na general talk about Mendong, no be promise about one street or haus.'],
    },
  },
  etoudi: {
    label: 'Etoudi, Yaoundé', aliases: ['etoudi'],
    en: {
      what: 'Etoudi is a residential quarter of Yaoundé, known for its market and its family houses, on the northern side of the city.',
      pros: ['Family houses and a big market nearby.', 'Rents are reasonable.', 'A lively quarter with daily life close by.'],
      cons: ['Traffic on the main road can be slow.', 'Some streets are steep or rough in the rain.', 'Water and light can be irregular.'],
      check: ['Check the road in the rain and ask neighbours about water and light.', 'Visit in the evening to judge noise and security.', 'This is general guidance about Etoudi, not a promise about one street or house.'],
    },
    fr: {
      what: 'Etoudi est un quartier résidentiel de Yaoundé, connu pour son marché et ses maisons familiales, au nord de la ville.',
      pros: ['Maisons familiales et un grand marché à proximité.', 'Loyers raisonnables.', 'Un quartier animé avec la vie quotidienne à côté.'],
      cons: ['La circulation sur la route principale peut être lente.', 'Certaines rues sont en pente ou difficiles sous la pluie.', 'L’eau et la lumière peuvent être irrégulières.'],
      check: ['Vérifiez la route sous la pluie et demandez aux voisins pour l’eau et la lumière.', 'Visitez le soir pour juger le bruit et la sécurité.', 'Ceci est une orientation générale sur Etoudi, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Etoudi na residential quarter of Yaoundé, wey people know for market and family haus, for north side of city.',
      pros: ['Family haus and big market near.', 'Rent reasonable.', 'Lively quarter with daily life near.'],
      cons: ['Traffic for main road fit slow.', 'Some street steep or rough for rain.', 'Water and light fit dey cut.'],
      check: ['Check road for rain and ask neighbour about water and light.', 'Visit for evening to judge noise and security.', 'Na general talk about Etoudi, no be promise about one street or haus.'],
    },
  },
  emana: {
    label: 'Emana, Yaoundé', aliases: ['emana'],
    en: {
      what: 'Emana is a residential quarter of Yaoundé, popular with families and students — houses, small shops and schools.',
      pros: ['Family quarter with houses and schools nearby.', 'Rents are affordable.', 'Calmer than the centre.'],
      cons: ['Further from the centre — transport matters.', 'Some roads are rough in the rainy season.', 'Fewer big markets nearby.'],
      check: ['Check transport to work or school — time it at rush hour.', 'Ask neighbours about water, light and the road in the rain.', 'This is general guidance about Emana, not a promise about one street or house.'],
    },
    fr: {
      what: 'Emana est un quartier résidentiel de Yaoundé, apprécié des familles et des étudiants — maisons, petites boutiques et écoles.',
      pros: ['Quartier familial avec maisons et écoles à proximité.', 'Loyers abordables.', 'Plus calme que le centre.'],
      cons: ['Plus loin du centre — les transports comptent.', 'Certaines routes sont difficiles en saison des pluies.', 'Moins de grands marchés à proximité.'],
      check: ['Vérifiez le transport vers le travail ou l’école — chronométrez aux heures de pointe.', 'Demandez aux voisins pour l’eau, la lumière et la route sous la pluie.', 'Ceci est une orientation générale sur Emana, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Emana na residential quarter of Yaoundé, wey family and student like — haus, small shop and school.',
      pros: ['Family quarter with haus and school near.', 'Rent cheap.', 'Calm pass centre.'],
      cons: ['Far from centre — transport matter.', 'Some road rough for rainy season.', 'Few big market near.'],
      check: ['Check transport go work or school — time am for rush hour.', 'Ask neighbour about water, light and road for rain.', 'Na general talk about Emana, no be promise about one street or haus.'],
    },
  },
  bafoussam: {
    label: 'Bafoussam', aliases: ['bafoussam'],
    en: {
      what: 'Bafoussam is the main town of the West region — a trading town with big markets, cooler mountain air, and farming all around.',
      pros: ['Big markets and trade — good for sellers and farmers.', 'Cooler air than Douala.', 'Rents are much cheaper than Douala or Yaoundé.'],
      cons: ['Fewer office and company jobs than the big cities.', 'Some roads are rough, especially in the rainy season.', 'Fewer services and entertainment.'],
      check: ['Ask about transport to Douala or Yaoundé if you travel often.', 'Check water and light in the quarter before you pay.', 'This is general guidance about Bafoussam, not a promise about one street or house.'],
    },
    fr: {
      what: 'Bafoussam est la principale ville de la région de l’Ouest — une ville de commerce avec de grands marchés, un air de montagne plus frais, et l’agriculture tout autour.',
      pros: ['De grands marchés et du commerce — bien pour les vendeurs et les agriculteurs.', 'Air plus frais qu’à Douala.', 'Les loyers sont bien moins chers qu’à Douala ou Yaoundé.'],
      cons: ['Moins d’emplois de bureau et d’entreprise que dans les grandes villes.', 'Certaines routes sont difficiles, surtout en saison des pluies.', 'Moins de services et de loisirs.'],
      check: ['Renseignez-vous sur les transports vers Douala ou Yaoundé si vous voyagez souvent.', 'Vérifiez l’eau et la lumière dans le quartier avant de payer.', 'Ceci est une orientation générale sur Bafoussam, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Bafoussam na main town of West region — trading town with big market, cool mountain air, and farm all around.',
      pros: ['Big market and trade — good for seller and fama.', 'Cool air pass Douala.', 'Rent cheap well well pass Douala or Yaoundé.'],
      cons: ['Office and company work small pass big city.', 'Some road rough, especially for rainy season.', 'Few service and enjoyment.'],
      check: ['Ask about transport go Douala or Yaoundé if you dey travel often.', 'Check water and light for quarter before you pay.', 'Na general talk about Bafoussam, no be promise about one street or haus.'],
    },
  },
  bamenda: {
    label: 'Bamenda', aliases: ['bamenda'],
    en: {
      what: 'Bamenda is the main town of the North-West region — cool highland air, markets, schools and farming around. Life here has been harder in recent years, so check the situation on the ground.',
      pros: ['Cool air and green hills.', 'Big markets and trade; rents are cheaper than Douala.', 'Strong community and schools.'],
      cons: ['Fewer jobs than Douala or Yaoundé.', 'Movement can be difficult at times — ask people on the ground.', 'Some services are limited.'],
      check: ['Ask people living there now about safety and movement before you travel or pay.', 'Check water, light and transport in the quarter.', 'This is general guidance about Bamenda, not a promise about one street or house.'],
    },
    fr: {
      what: 'Bamenda est la principale ville de la région du Nord-Ouest — air frais des hauts plateaux, marchés, écoles et agriculture autour. La vie y a été plus difficile ces dernières années, donc vérifiez la situation sur place.',
      pros: ['Air frais et collines vertes.', 'De grands marchés et du commerce ; loyers moins chers qu’à Douala.', 'Communauté forte et écoles.'],
      cons: ['Moins d’emplois qu’à Douala ou Yaoundé.', 'Les déplacements peuvent être difficiles par moments — demandez aux gens sur place.', 'Certains services sont limités.'],
      check: ['Demandez aux gens qui y vivent maintenant pour la sécurité et les déplacements avant de voyager ou de payer.', 'Vérifiez l’eau, la lumière et les transports dans le quartier.', 'Ceci est une orientation générale sur Bamenda, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Bamenda na main town of North-West region — cool highland air, market, school and farm around. Life for here don hard for recent year, so check situation for ground.',
      pros: ['Cool air and green hill.', 'Big market and trade; rent cheap pass Douala.', 'Strong community and school.'],
      cons: ['Work small pass Douala or Yaoundé.', 'Movement fit hard sometimes — ask people for ground.', 'Some service limited.'],
      check: ['Ask people wey dey live there now about safety and movement before you travel or pay.', 'Check water, light and transport for quarter.', 'Na general talk about Bamenda, no be promise about one street or haus.'],
    },
  },
  garoua: {
    label: 'Garoua', aliases: ['garoua'],
    en: {
      what: 'Garoua is the main town of the North region — hot and dry, on the Benue river, with trade, farming and cattle around.',
      pros: ['Big trade town for the North; rents are cheap.', 'Markets for cattle, grain and goods.', 'A slower, calmer pace than Douala.'],
      cons: ['Very hot, especially in the dry season.', 'Fewer office and company jobs.', 'Far from Douala and Yaoundé — travel takes time.'],
      check: ['Check water in the dry season — it matters most then.', 'Ask about transport and the road in the rainy season.', 'This is general guidance about Garoua, not a promise about one street or house.'],
    },
    fr: {
      what: 'Garoua est la principale ville de la région du Nord — chaude et sèche, sur le fleuve Bénoué, avec commerce, agriculture et élevage autour.',
      pros: ['Grande ville de commerce pour le Nord ; loyers bon marché.', 'Marchés pour le bétail, les céréales et les marchandises.', 'Un rythme plus lent et plus calme qu’à Douala.'],
      cons: ['Très chaud, surtout en saison sèche.', 'Moins d’emplois de bureau et d’entreprise.', 'Loin de Douala et Yaoundé — le voyage prend du temps.'],
      check: ['Vérifiez l’eau en saison sèche — c’est là que ça compte le plus.', 'Renseignez-vous sur les transports et la route en saison des pluies.', 'Ceci est une orientation générale sur Garoua, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Garoua na main town of North region — hot and dry, for Benue river, with trade, farm and cattle around.',
      pros: ['Big trade town for North; rent cheap.', 'Market for cattle, grain and goods.', 'Slow calm pace pass Douala.'],
      cons: ['Very hot, especially for dry season.', 'Few office and company work.', 'Far from Douala and Yaoundé — travel dey take time.'],
      check: ['Check water for dry season — na then e matter pass.', 'Ask about transport and road for rainy season.', 'Na general talk about Garoua, no be promise about one street or haus.'],
    },
  },
  ngaoundere: {
    label: 'Ngaoundéré', aliases: ['ngaoundere', 'ngaoundéré'],
    en: {
      what: 'Ngaoundéré is the main town of the Adamawa region — a cooler highland town, a railway and road junction, with cattle trade and farming around.',
      pros: ['Cooler air than Garoua; a railway and road junction.', 'Cattle and farm trade.', 'Rents are cheap.'],
      cons: ['Fewer jobs than the big southern cities.', 'Far from Douala and Yaoundé.', 'Fewer services and shops.'],
      check: ['Ask about transport and the railway if you travel south often.', 'Check water and light in the quarter.', 'This is general guidance about Ngaoundéré, not a promise about one street or house.'],
    },
    fr: {
      what: 'Ngaoundéré est la principale ville de la région de l’Adamaoua — une ville de plateau plus fraîche, un carrefour ferroviaire et routier, avec commerce de bétail et agriculture autour.',
      pros: ['Air plus frais qu’à Garoua ; un carrefour ferroviaire et routier.', 'Commerce de bétail et agriculture.', 'Loyers bon marché.'],
      cons: ['Moins d’emplois que dans les grandes villes du sud.', 'Loin de Douala et Yaoundé.', 'Moins de services et de boutiques.'],
      check: ['Renseignez-vous sur les transports et le train si vous voyagez souvent vers le sud.', 'Vérifiez l’eau et la lumière dans le quartier.', 'Ceci est une orientation générale sur Ngaoundéré, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Ngaoundéré na main town of Adamawa region — cool highland town, railway and road junction, with cattle trade and farm around.',
      pros: ['Cool air pass Garoua; railway and road junction.', 'Cattle and farm trade.', 'Rent cheap.'],
      cons: ['Work small pass big south city.', 'Far from Douala and Yaoundé.', 'Few service and shop.'],
      check: ['Ask about transport and train if you dey travel south often.', 'Check water and light for quarter.', 'Na general talk about Ngaoundéré, no be promise about one street or haus.'],
    },
  },
  bertoua: {
    label: 'Bertoua', aliases: ['bertoua'],
    en: {
      what: 'Bertoua is the main town of the East region — a forest town with timber, farming and trade, quieter than Douala or Yaoundé.',
      pros: ['Timber, farming and trade work.', 'Rents are cheap; life is calmer.', 'Green forest region.'],
      cons: ['Fewer jobs and services than the big cities.', 'Roads can be rough, especially in the rainy season.', 'Far from Douala — travel takes time.'],
      check: ['Check the road in the rainy season before you travel or move.', 'Ask neighbours about water and light.', 'This is general guidance about Bertoua, not a promise about one street or house.'],
    },
    fr: {
      what: 'Bertoua est la principale ville de la région de l’Est — une ville de forêt avec le bois, l’agriculture et le commerce, plus calme que Douala ou Yaoundé.',
      pros: ['Travail du bois, agriculture et commerce.', 'Loyers bon marché ; vie plus calme.', 'Région de forêt verte.'],
      cons: ['Moins d’emplois et de services que dans les grandes villes.', 'Les routes peuvent être difficiles, surtout en saison des pluies.', 'Loin de Douala — le voyage prend du temps.'],
      check: ['Vérifiez la route en saison des pluies avant de voyager ou de déménager.', 'Demandez aux voisins pour l’eau et la lumière.', 'Ceci est une orientation générale sur Bertoua, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Bertoua na main town of East region — forest town with timber, farm and trade, quiet pass Douala or Yaoundé.',
      pros: ['Timber, farm and trade work.', 'Rent cheap; life calm.', 'Green forest region.'],
      cons: ['Work and service small pass big city.', 'Road fit rough, especially for rainy season.', 'Far from Douala — travel dey take time.'],
      check: ['Check road for rainy season before you travel or move.', 'Ask neighbour about water and light.', 'Na general talk about Bertoua, no be promise about one street or haus.'],
    },
  },
  ebolowa: {
    label: 'Ebolowa', aliases: ['ebolowa'],
    en: {
      what: 'Ebolowa is the main town of the South region — farming, cocoa and trade, with a calm, green setting.',
      pros: ['Farming and cocoa trade; food is plentiful.', 'Rents are cheap; life is calm.', 'Green and quiet.'],
      cons: ['Fewer jobs than Douala or Yaoundé.', 'Services and shops are limited.', 'Roads can be rough in the rain.'],
      check: ['Check transport to Yaoundé or Douala if you travel often.', 'Ask neighbours about water and light.', 'This is general guidance about Ebolowa, not a promise about one street or house.'],
    },
    fr: {
      what: 'Ebolowa est la principale ville de la région du Sud — agriculture, cacao et commerce, dans un cadre calme et vert.',
      pros: ['Agriculture et commerce du cacao ; la nourriture est abondante.', 'Loyers bon marché ; vie calme.', 'Vert et tranquille.'],
      cons: ['Moins d’emplois qu’à Douala ou Yaoundé.', 'Services et boutiques limités.', 'Les routes peuvent être difficiles sous la pluie.'],
      check: ['Vérifiez les transports vers Yaoundé ou Douala si vous voyagez souvent.', 'Demandez aux voisins pour l’eau et la lumière.', 'Ceci est une orientation générale sur Ebolowa, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Ebolowa na main town of South region — farm, cocoa and trade, with calm green place.',
      pros: ['Farm and cocoa trade; food plenty.', 'Rent cheap; life calm.', 'Green and quiet.'],
      cons: ['Work small pass Douala or Yaoundé.', 'Service and shop limited.', 'Road fit rough for rain.'],
      check: ['Check transport go Yaoundé or Douala if you dey travel often.', 'Ask neighbour about water and light.', 'Na general talk about Ebolowa, no be promise about one street or haus.'],
    },
  },
  limbe: {
    label: 'Limbe', aliases: ['limbe'],
    en: {
      what: 'Limbe is a coastal town in the South-West, by the sea and the mountain — beaches, fishing, tourism and the port, with cooler sea air.',
      pros: ['Sea, beaches and fresh fish; tourism work.', 'Cooler sea air than Douala.', 'A smaller, calmer town to live in.'],
      cons: ['Fewer big-company jobs than Douala.', 'Rains are heavy in the rainy season.', 'Some areas are far from the main road.'],
      check: ['Check the house in heavy rain — Limbe rains a lot.', 'Ask neighbours about water, light and the road.', 'This is general guidance about Limbe, not a promise about one street or house.'],
    },
    fr: {
      what: 'Limbe est une ville côtière du Sud-Ouest, entre la mer et la montagne — plages, pêche, tourisme et port, avec un air marin plus frais.',
      pros: ['Mer, plages et poisson frais ; travail du tourisme.', 'Air marin plus frais qu’à Douala.', 'Une ville plus petite et plus calme pour vivre.'],
      cons: ['Moins d’emplois de grandes entreprises qu’à Douala.', 'Les pluies sont fortes en saison des pluies.', 'Certains endroits sont loin de la route principale.'],
      check: ['Vérifiez la maison sous les fortes pluies — il pleut beaucoup à Limbe.', 'Demandez aux voisins pour l’eau, la lumière et la route.', 'Ceci est une orientation générale sur Limbe, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Limbe na coastal town for South-West, near sea and mountain — beach, fish, tourism and port, with cool sea air.',
      pros: ['Sea, beach and fresh fish; tourism work.', 'Cool sea air pass Douala.', 'Small calm town to live.'],
      cons: ['Big company work small pass Douala.', 'Rain heavy for rainy season.', 'Some area far from main road.'],
      check: ['Check haus for heavy rain — Limbe rain plenty.', 'Ask neighbour about water, light and road.', 'Na general talk about Limbe, no be promise about one street or haus.'],
    },
  },
  buea: {
    label: 'Buea', aliases: ['buea'],
    en: {
      what: 'Buea is a mountain town in the South-West, on the slopes of Mount Fako — cool air, the university, and farming around. A student town.',
      pros: ['Cool mountain air; a university town with students everywhere.', 'Farming and small trade around.', 'Rents are cheaper than Douala.'],
      cons: ['Steep roads — walking uphill every day is hard.', 'Movement can be difficult at times — ask people on the ground.', 'Rain and fog are common on the mountain.'],
      check: ['Check the hill road in the rain — can a taxi climb it?', 'Ask people living there now about safety and movement.', 'This is general guidance about Buea, not a promise about one street or house.'],
    },
    fr: {
      what: 'Buea est une ville de montagne du Sud-Ouest, sur les pentes du Mont Fako — air frais, université, et agriculture autour. Une ville d’étudiants.',
      pros: ['Air frais de montagne ; une ville universitaire avec des étudiants partout.', 'Agriculture et petit commerce autour.', 'Loyers moins chers qu’à Douala.'],
      cons: ['Routes en pente — marcher en montée chaque jour est difficile.', 'Les déplacements peuvent être difficiles par moments — demandez aux gens sur place.', 'Pluie et brouillard fréquents sur la montagne.'],
      check: ['Vérifiez la route en pente sous la pluie — un taxi peut-il monter ?', 'Demandez aux gens qui y vivent maintenant pour la sécurité et les déplacements.', 'Ceci est une orientation générale sur Buea, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Buea na mountain town for South-West, for side of Mount Fako — cool air, university, and farm around. Na student town.',
      pros: ['Cool mountain air; university town with student everywhere.', 'Farm and small trade around.', 'Rent cheap pass Douala.'],
      cons: ['Steep road — waka go up hill every day hard.', 'Movement fit hard sometimes — ask people for ground.', 'Rain and fog dey common for mountain.'],
      check: ['Check hill road for rain — taxi fit climb am?', 'Ask people wey dey live there now about safety and movement.', 'Na general talk about Buea, no be promise about one street or haus.'],
    },
  },
  kribi: {
    label: 'Kribi', aliases: ['kribi'],
    en: {
      what: 'Kribi is a beach town in the South — sea, fishing, tourism and the deep-sea port, with a slow, calm pace.',
      pros: ['Beaches, fresh fish and tourism work.', 'Calm and clean air by the sea.', 'The port brings new work.'],
      cons: ['Fewer jobs than Douala or Yaoundé.', 'A small town — fewer schools and hospitals.', 'Travel to Douala takes time.'],
      check: ['Check the house for sea damp and rain.', 'Ask neighbours about water, light and transport.', 'This is general guidance about Kribi, not a promise about one street or house.'],
    },
    fr: {
      what: 'Kribi est une ville balnéaire du Sud — mer, pêche, tourisme et port en eau profonde, avec un rythme lent et calme.',
      pros: ['Plages, poisson frais et travail du tourisme.', 'Air calme et propre au bord de la mer.', 'Le port apporte de nouveaux emplois.'],
      cons: ['Moins d’emplois qu’à Douala ou Yaoundé.', 'Une petite ville — moins d’écoles et d’hôpitaux.', 'Le voyage vers Douala prend du temps.'],
      check: ['Vérifiez la maison pour l’humidité marine et la pluie.', 'Demandez aux voisins pour l’eau, la lumière et les transports.', 'Ceci est une orientation générale sur Kribi, pas une promesse sur une rue ou une maison.'],
    },
    pidgin: {
      what: 'Kribi na beach town for South — sea, fish, tourism and deep-sea port, with slow calm pace.',
      pros: ['Beach, fresh fish and tourism work.', 'Calm clean air near sea.', 'Port dey bring new work.'],
      cons: ['Work small pass Douala or Yaoundé.', 'Small town — few school and hospital.', 'Travel go Douala dey take time.'],
      check: ['Check haus for sea wet and rain.', 'Ask neighbour about water, light and transport.', 'Na general talk about Kribi, no be promise about one street or haus.'],
    },
  },
};

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------
function findIn(table, text) {
  const t = norm(text);
  if (!t) return null;
  const words = t.split(/\s+/).filter(Boolean);
  let best = null;
  for (const [key, entry] of Object.entries(table)) {
    const names = [key, entry.label, ...(entry.aliases || [])].map(norm);
    for (const w of words) {
      if (names.some((n) => n === w || (w.length > 3 && n.includes(w)))) {
        // Prefer an exact full-phrase match (e.g. "single room", "2 bedroom").
        const phrase = names.some((n) => n.length > 2 && t.includes(n));
        const score = phrase ? 10 : 1;
        if (!best || score > best.score) best = { key, entry, score };
      }
    }
  }
  return best ? { key: best.key, entry: best.entry } : null;
}

function knownList(table, lang) {
  return Object.values(table).map((e) => e.label).join(', ');
}

module.exports = {
  JOBS, HOUSES, LOCATIONS, norm,
  findJob: (text) => findIn(JOBS, text),
  findHouse: (text) => findIn(HOUSES, text),
  findLocation: (text) => findIn(LOCATIONS, text),
  knownJobs: () => knownList(JOBS),
  knownHouses: () => knownList(HOUSES),
  knownLocations: () => knownList(LOCATIONS),
};
