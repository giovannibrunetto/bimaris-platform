export type TerritorySlug =
  | "messina-stretto"
  | "area-ionica"
  | "area-tirrenica"
  | "milazzo-tirrenica"
  | "nebrodi"
  | "isole-eolie";

export type CategorySlug =
  | "degustazioni"
  | "mare"
  | "avventura"
  | "trekking-natura"
  | "visite-guidate"
  | "artigianato-laboratori";

export type HistoricalPeriodKey =
  | "antichita"
  | "medioevo"
  | "rinascimento-cinquecento"
  | "seicento-settecento"
  | "ottocento"
  | "novecento"
  | "trasversale";

export type Experience = {
  id: string;
  slug: string;
  name: string;
  excerpt: string;
  description: string;
  territory: TerritorySlug;
  /** Public category assigned from the stored category or the selected activities and interests. */
  category: CategorySlug;
  categoryName: string;
  interestKey?: string;
  interestNames?: string[];
  activityNames?: string[];
  location: string;
  duration?: string;
  priceFrom?: number;
  operatorName: string;
  operatorSlug?: string;
  operatorWhatsapp?: string;
  operatorPhone?: string;
  operatorEmail?: string;
  operatorWebsite?: string;
  operatorInstagram?: string;
  whySelected: string;
  featured?: boolean;
  bookable?: boolean;
  bookingUrl?: string;
  bookingNote?: string;
  meetingPoint?: string;
  googleMapsQuery?: string;
  latitude?: number;
  longitude?: number;
  imageUrl?: string;
  imageAlt?: string;
};

export type CultureSource = {
  label: string;
  url: string;
  sourceType?: string;
  note?: string;
};

export type CultureImage = {
  imageUrl: string;
  altText?: string;
  caption?: string;
  author?: string;
  license?: string;
  sourceUrl?: string;
  licenseUrl?: string;
  isPrimary?: boolean;
};

export type CultureEntry = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  category: string;
  placeName: string;
  address?: string;
  googleMapsQuery: string;
  latitude?: number;
  longitude?: number;
  sourceLabel?: string;
  sourceUrl?: string;
  sources: CultureSource[];
  featured?: boolean;
  imageUrl?: string;
  imageAlt?: string;
  imageAuthor?: string;
  imageLicense?: string;
  imageSourceUrl?: string;
  imageLicenseUrl?: string;
  images: CultureImage[];
  primaryHistoricalPeriod?: HistoricalPeriodKey;
  historicalPeriods: HistoricalPeriodKey[];
  historicalPeriodNote?: string;
  historicalSortYear?: number;
};

export type AnalyticsEventName =
  | "page_view"
  | "experience_view"
  | "operator_view"
  | "territory_view"
  | "itinerary_view"
  | "map_open"
  | "map_marker_click"
  | "map_custom_route_open_google"
  | "map_route_open_google"
  | "route_open"
  | "village_custom_route_open_google"
  | "search"
  | "filter_used"
  | "favorite_added"
  | "favorite_removed"
  | "phone_click"
  | "whatsapp_click"
  | "website_click"
  | "instagram_click"
  | "directions_click"
  | "booking_click"
  | "share_click"
  | "operator_application_started"
  | "operator_application_submitted";