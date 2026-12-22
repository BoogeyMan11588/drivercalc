export type PricingBillingMethod = 'labor' | 'vehicle';

export interface CustomerPricingRule {
  id: string;
  name: string;
  customer: string;
  department: string;
  workType: string;
  position: string;
  billingMethod: PricingBillingMethod;
  rate: number;
  active: boolean;
  createdAt: string;
}

export interface PricingMatchContext {
  customer: string;
  department: string;
  workType: string;
  position: string;
  billingMethod: PricingBillingMethod;
}

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase();
}

/**
 * Empty rule dimensions are wildcards. Matching is exact except position,
 * which intentionally supports a contains match for existing position labels.
 * The most specific active rule wins; ties preserve settings-list order.
 */
export function findCustomerPricingRule(
  rules: CustomerPricingRule[],
  context: PricingMatchContext,
): CustomerPricingRule | undefined {
  const candidates = rules
    .filter((rule) => rule.active && Number.isFinite(rule.rate) && rule.rate >= 0)
    .filter((rule) => {
      const dimensions: Array<[string, string]> = [
        [rule.customer, context.customer],
        [rule.department, context.department],
        [rule.workType, context.workType],
      ];
      if (dimensions.some(([configured, actual]) =>
        normalized(configured) !== '' && normalized(configured) !== normalized(actual))) return false;
      if (normalized(rule.position) && !normalized(context.position).includes(normalized(rule.position))) return false;
      return rule.billingMethod === context.billingMethod;
    })
    .map((rule) => ({
      rule,
      specificity: [rule.customer, rule.department, rule.workType, rule.position]
        .filter((value) => normalized(value) !== '').length,
    }))
    .sort((a, b) => b.specificity - a.specificity);

  return candidates[0]?.rule;
}
