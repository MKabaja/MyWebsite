import type { Project } from './projects.types';

export const linkerProject: Project = {
	slug: 'linker',
	title: 'Linker',
	type: { pl: 'Narzędzie wewnętrzne', en: 'Internal tool' },
	lead: {
		pl: 'Narzędzie dla sklepu internetowego: obsługa zwrotów ze skanerem etykiet na telefonie i podgląd oferty hurtowni.',
		en: 'A tool for an online store: handling returns with a label scanner on a phone, plus a view of the wholesaler’s offer.',
	},
	status: 'in-progress',
	statusNote: {
		pl: 'Działa w sklepie, rozwijam go w pracy',
		en: 'Live in the store, I keep building it at work',
	},
	role: { pl: 'Projekt i implementacja', en: 'Design & development' },
	period: { pl: '10/2026 – obecnie', en: '10/2026 – present' },
	stack: ['Next.js', 'React', 'TypeScript', 'PostgreSQL', 'Docker'],
	media: {
		kind: 'video',
		mp4: '/video/linker.mp4',
		cover: '/images/projects/linker.jpg',
	},
	links: {
		live: 'https://linker-demo.duckdns.org/login',
		repositories: [{ url: 'https://github.com/MKabaja/linker' }],
	},
	content: [
		{
			type: 'paragraph',
			text: {
				pl: 'Linker to narzędzie, które piszę dla sklepu internetowego. Na produkcję trafił najpierw moduł zwrotów. Do magazynu codziennie wracają paczki, a znalezienie zamówienia było żmudne: dane klienta na etykiecie są zagwiazdkowane, paczka ma kilka numerów, a API BaseLinkera nie szuka po numerze przesyłki.',
				en: 'Linker is a tool I’m building for an online store. The returns module went live first. Parcels come back to the warehouse every day, and finding the right order used to be tedious: customer details on the label are masked, a parcel has several numbers, and the BaseLinker API can’t search by shipment number.',
			},
		},
		{
			type: 'paragraph',
			text: {
				pl: 'Teraz pracownik skanuje etykietę telefonem, Linker sam znajduje zamówienie, a potem zapisuje zwrócone produkty z historią zmian. Gdy kod kreskowy nic nie da, tekst z etykiety odczytuje OCR. Gdy dopasowanie jest pewne, zwrot przyjmuje się automatycznie, a gdy nie, Linker pokazuje kandydatów do sprawdzenia. Przyjęcie zwrotu zajmuje teraz około 40% mniej czasu.',
				en: 'Now an employee scans the label with a phone, Linker finds the order on its own and then saves the returned products with a change history. If the barcode gives nothing, OCR reads the label text. When the match is certain, the return is accepted automatically; when it isn’t, Linker shows candidates to check. Accepting a return now takes about 40% less time.',
			},
		},
		{
			type: 'paragraph',
			text: {
				pl: 'Drugi moduł to podgląd produktów z hurtowni: wyszukiwanie po EAN i nazwie, dane odświeżane w tle. Następny krok to zamówienia, które utknęły przez brak towaru, porównane z ofertą hurtowni.',
				en: 'The second module is a view of the wholesaler’s products: search by EAN and name, with data refreshed in the background. Next up are orders stuck on missing stock, matched against the wholesaler’s offer.',
			},
		},
	],
	caseStudy: {
		stackGroups: [
			{
				name: 'frontend',
				technologies: [
					'Next.js',
					'React',
					'TypeScript',
					'Tailwind CSS',
					'shadcn/ui',
					'base-ui',
					'TanStack Table',
					'Motion',
				],
			},
			{
				name: 'backend',
				technologies: [
					'PostgreSQL',
					'Drizzle ORM',
					'Zod',
					'BaseLinker API',
					'Python OCR (RapidOCR)',
				],
			},
			{ name: 'quality', technologies: ['Vitest', 'Biome'] },
			{
				name: 'infrastructure',
				technologies: ['Docker', 'GitHub Actions', 'pm2', 'Caddy'],
			},
		],
		problems: [
			{
				title: {
					pl: 'Na etykiecie zwrotu nie ma numeru zamówienia',
					en: 'The return label has no order number',
				},
				problem: {
					pl: 'Ręczne szukanie w BaseLinkerze po numerze paczki, nazwisku albo telefonie. Paczka ma kilka numerów, a API nie szuka po numerze przesyłki.',
					en: 'Searching BaseLinker by hand by parcel number, surname or phone. A parcel has several numbers, and the API can’t search by shipment number.',
				},
				solution: {
					pl: 'Linker trzyma własny indeks zamówień, odświeżany co 2 minuty. Z etykiety wyciąga ślady (numery paczek, numer zwrotu Allegro, telefony, kody pocztowe, nazwiska) i dopasowuje zamówienie.',
					en: 'Linker keeps its own order index, refreshed every 2 minutes. It pulls clues from the label (parcel numbers, the Allegro return number, phone numbers, postcodes, surnames) and matches the order.',
				},
			},
			{
				title: { pl: 'Pewność dopasowania', en: 'Match confidence' },
				problem: {
					pl: 'Automatyczne przyjęcie zwrotu nie może pomylić zamówień, a słaby ślad, jak sam kod pocztowy, niczego nie przesądza.',
					en: 'Accepting a return automatically must never mix up orders, and a weak clue, like a postcode alone, proves nothing.',
				},
				solution: {
					pl: 'Punktacja w bitach: każdy ślad waży tyle, jak rzadki jest w indeksie. Automatyczne przyjęcie wymaga śladu identyfikującego i wyraźnej przewagi. W pozostałych przypadkach pracownik widzi kandydatów z procentem dopasowania i listą produktów.',
					en: 'Scoring in bits: each clue weighs as much as it is rare in the index. Automatic acceptance needs an identifying clue and a clear lead. Otherwise the employee sees candidates with a match percentage and their product lists.',
				},
			},
			{
				title: {
					pl: 'Odczyt etykiet z telefonu',
					en: 'Reading labels with a phone',
				},
				problem: {
					pl: 'Etykiety InPost, DPD, DHL, Orlen Paczka i Allegro One wyglądają różnie, a kod kreskowy nie zawsze się czyta.',
					en: 'InPost, DPD, DHL, Orlen Paczka and Allegro One labels all look different, and the barcode doesn’t always scan.',
				},
				solution: {
					pl: 'Kody czyta przeglądarka w osobnym wątku, a tekst z etykiety lokalna usługa OCR, z tesseract.js jako zapasem. Kamera w telefonie wymaga HTTPS, więc aplikacja ma własny certyfikat w sieci lokalnej.',
					en: 'The browser reads barcodes in a separate thread, and a local OCR service reads the label text, with tesseract.js as a fallback. The phone camera needs HTTPS, so the app has its own certificate on the local network.',
				},
			},
			{
				title: {
					pl: 'Limity API BaseLinkera',
					en: 'BaseLinker API limits',
				},
				problem: {
					pl: 'Synchronizacja zamówień nie może blokować pracy ani przekraczać limitu zapytań.',
					en: 'Syncing orders can’t block anyone’s work or exceed the request limit.',
				},
				solution: {
					pl: 'Kolejka zapytań z przerwami między wywołaniami i synchronizacja w tle.',
					en: 'A request queue with pauses between calls, and syncing in the background.',
				},
			},
			{
				title: {
					pl: 'Wdrożenie bez uprawnień roota',
					en: 'Deploying without root access',
				},
				problem: {
					pl: 'Serwer miał starą bibliotekę systemową, na której natywny kompilator Next.js nie startuje, a roota nie było.',
					en: 'The server had an old system library that the native Next.js compiler won’t start on, and there was no root access.',
				},
				solution: {
					pl: 'Node, PostgreSQL i OCR działają z katalogu domowego, build idzie przez wariant WASM, a pm2 i Caddy dbają o restart i certyfikat HTTPS.',
					en: 'Node, PostgreSQL and OCR run from the home directory, the build uses the WASM variant, and pm2 and Caddy take care of restarts and the HTTPS certificate.',
				},
			},
			{
				title: {
					pl: 'Demo bez danych klientów',
					en: 'A demo without customer data',
				},
				problem: {
					pl: 'Prawdziwych zamówień nie można pokazać publicznie.',
					en: 'Real orders can’t be shown publicly.',
				},
				solution: {
					pl: 'Osobna wersja demo z atrapą API BaseLinkera, wygenerowanymi zwrotami i fałszywymi etykietami do zeskanowania z ekranu.',
					en: 'A separate demo with a mock BaseLinker API, generated returns and fake labels you can scan straight off the screen.',
				},
			},
		],
		stages: [
			{
				state: 'done',
				title: { pl: 'Szkielet aplikacji', en: 'App skeleton' },
				description: {
					pl: 'Layout, nawigacja, logowanie i role.',
					en: 'Layout, navigation, sign-in and roles.',
				},
			},
			{
				state: 'done',
				title: { pl: 'Produkty z hurtowni', en: 'Wholesaler products' },
				description: {
					pl: 'Tabela, wyszukiwanie po EAN i nazwie, cache na serwerze.',
					en: 'Table, search by EAN and name, server-side cache.',
				},
			},
			{
				state: 'done',
				title: { pl: 'Moduł zwrotów', en: 'Returns module' },
				description: {
					pl: 'Skaner na telefonie, OCR, lista z wyszukiwaniem, historia zmian. Na produkcji od grudnia.',
					en: 'Phone scanner, OCR, a searchable list and change history. In production since December.',
				},
			},
			{
				state: 'planned',
				title: { pl: 'Zamówienia z BaseLinkera', en: 'BaseLinker orders' },
				description: {
					pl: 'Zamówienia z brakami i dostępność w hurtowni po EAN.',
					en: 'Orders with missing stock and availability by EAN.',
				},
			},
			{
				state: 'planned',
				title: { pl: 'Lista zakupów i CSV', en: 'Shopping list and CSV' },
				description: {
					pl: 'Gotowy plik do importu w hurtowni i lista dla sklepów.',
					en: 'A file ready to import at the wholesaler and a list for the stores.',
				},
			},
		],
	},
};
