import { PublicLayout } from '../components/PublicLayout';
import { SeoHead } from '../components/SeoHead';
import { LandingPricingSection } from '../components/LandingPricingSection';

export function PricingPage() {
  return (
    <PublicLayout overlayHeader={false}>
      <SeoHead
        title="Pricing | AXIVON Free & Pro Multi-Account Trade Journal"
        description="Compare AXIVON Free ($0 forever with live market charts and MT5 HTML/XML/CSV imports) and Pro ($6.65/mo or $66.50/yr for unlimited accounts, AI screenshot import, and 8D analytics)."
        path="/pricing"
        keywords={[
          'AXIVON pricing',
          'AXIVON Pro pricing',
          'free trading journal plan',
          'MT5 trade journal pricing',
          'prop firm trading journal cost',
          'free live trading charts',
        ]}
      />
      <main className="pt-8 sm:pt-12">
        <LandingPricingSection />
      </main>
    </PublicLayout>
  );
}
