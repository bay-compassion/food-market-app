/**
 * Another place a guest can get food while the market is closed, as the closure page lists it.
 * Names and addresses are proper names and are not translated.
 */
export type OtherFoodMarket = {
	name: string;
	address: string;
	/** A map link for the address; opened outside the app. */
	mapUrl?: string;
	phone?: string;
};

/**
 * The places the closure page lists, nearest first. Empty until the market publishes its list: the
 * page leaves the section out rather than guess at anyone's hours or address.
 */
export const otherFoodMarkets: readonly OtherFoodMarket[] = [];
