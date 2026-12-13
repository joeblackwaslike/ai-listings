/**
 * Returns the offer body with Best Offer enabled. eBay reads the flag from
 * `listingPolicies.bestOfferTerms`; a top-level `bestOfferTerms` is ignored.
 */
export function withBestOffer(offer: Record<string, unknown>): Record<string, unknown> {
	const body = { ...offer };
	delete body.bestOfferTerms;
	const policies = (body.listingPolicies ?? {}) as Record<string, unknown>;
	return { ...body, listingPolicies: { ...policies, bestOfferTerms: { bestOfferEnabled: true } } };
}
