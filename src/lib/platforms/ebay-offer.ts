/**
 * Returns the offer body with Best Offer enabled. eBay reads the flag from
 * `listingPolicies.bestOfferTerms`; a top-level `bestOfferTerms` is ignored.
 * Existing terms (auto-accept and auto-decline prices) are kept.
 */
export function withBestOffer(offer: Record<string, unknown>): Record<string, unknown> {
	const body = { ...offer };
	delete body.bestOfferTerms;
	const policies = (body.listingPolicies ?? {}) as Record<string, unknown>;
	const terms = (policies.bestOfferTerms ?? {}) as Record<string, unknown>;
	return {
		...body,
		listingPolicies: { ...policies, bestOfferTerms: { ...terms, bestOfferEnabled: true } },
	};
}
