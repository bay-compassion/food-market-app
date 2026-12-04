/**
 * Another place a guest can get food while the market is closed, as the closure page lists it.
 * Names and addresses are proper names and are not translated.
 */
export type OtherFoodMarket = {
	name: string;
	/** The street address, as the food bank prints it, without the city. */
	address: string;
	phone?: string;
};

/**
 * The places in one city, and the Food Bank of Contra Costa and Solano's own page for that city,
 * which keeps each place's days and times. The closure page links there rather than copying hours,
 * which change around every holiday.
 */
export type FoodMarketCity = {
	/** A proper name; not translated. */
	city: string;
	url: string;
	/** Empty when the page only links to the food bank's list for the city. */
	markets: readonly OtherFoodMarket[];
};

/** The food bank's own finder: every site, searchable by city, ZIP code, and open day. */
export const foodBankFinderUrl = 'https://www.foodbankccs.org/find-food/foodbycity/';

/** The food bank's line for finding food and help with CalFresh, as it prints it. */
export const foodBankPhone = '855-309-FOOD (3663)';
export const foodBankPhoneHref = 'tel:+18553093663';

const cityPage = (slug: string) => `https://www.foodbankccs.org/map-city/${slug}/`;

/** A map search for a street address in one of the cities below. */
export function mapUrl(address: string, city: string): string {
	return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address}, ${city}, CA`)}`;
}

/**
 * Nearest city first. Read from the food bank's city pages on 2026-12-04; check them again before
 * changing this list. Only programs open to anyone are listed by name: sites limited to a city's
 * residents, to seniors, or that require proof of address are on the food bank's page instead,
 * where their conditions are spelled out.
 */
export const foodMarketCities: readonly FoodMarketCity[] = [
	{
		city: 'Bay Point',
		url: cityPage('bay-point'),
		markets: [
			{ name: 'Ambrose Community Center', address: '3105 Willow Pass Rd' },
			{
				name: 'Bay Area Community Resources: ECRC at West Pittsburg Community Church',
				address: '204 Bailey Rd',
				phone: '510-619-8039',
			},
			{ name: 'Delta Baptist Church (Drive-Thru)', address: '500 Pacifica Ave' },
		],
	},
	{
		city: 'Pittsburg',
		url: cityPage('pittsburg'),
		markets: [
			{
				name: 'Diane Avenue Church of Christ',
				address: '283 Diane Ave',
				phone: '925-432-6040',
			},
			{
				name: 'First Baptist Church Family Life Center',
				address: '224 Linda Vista Ave',
				phone: '925-473-2018',
			},
			{
				name: 'Greater Faith Missionary Baptist Church',
				address: '4150 Railroad Ave',
				phone: '925-322-5728',
			},
			{
				name: 'Loaves and Fishes at St. Vincent de Paul Building',
				address: '1415 Simpson Ct',
				phone: '925-293-4792',
			},
			{
				name: 'New Destiny Church (Drive-Thru)',
				address: '1411 E Leland Rd',
				phone: '925-439-8989',
			},
			{ name: 'Pittsburg City Park', address: '60 Civic Ave' },
			{
				name: 'Pittsburg United Methodist Church',
				address: '153 W Leland Rd',
				phone: '925-432-7614',
			},
			{
				name: 'St. Vincent de Paul Society Pittsburg',
				address: '2210 Gladstone Dr',
				phone: '925-439-5060',
			},
		],
	},
	{ city: 'Concord', url: cityPage('concord'), markets: [] },
	{ city: 'Antioch', url: cityPage('antioch'), markets: [] },
	{ city: 'Martinez', url: cityPage('martinez'), markets: [] },
];
