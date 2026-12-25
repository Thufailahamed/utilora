import type { DealType } from "../types.ts";
import type { OfficialOffer } from "./official.ts";

/**
 * Offers of shops, restaurants, travel companies and museums, read on their own
 * pages on 25 December 2026. Same rules as official.ts: `proof` must be on the page.
 */
type Rest = Partial<OfficialOffer>;
const STORE_OFFERS: OfficialOffer[] = [];
let merchant = "";
let url = "";
let category = "";
let countries: string[] | undefined;
/** The next offers belong to this shop. */
const at = (
  name: string,
  page: string,
  group: string,
  where: string[] | undefined = ["US"],
) => {
  merchant = name;
  url = page;
  category = group;
  countries = where;
};
const add = (
  id: string,
  type: DealType,
  title: string,
  summary: string,
  proof: string,
  more: Rest = {},
) =>
  STORE_OFFERS.push({
    id,
    merchant,
    url,
    type,
    category,
    // Lists show titles alone, so each names its shop.
    title: title.includes(merchant.split(" ")[0]!.replace(/['’]s$/, ""))
      ? title
      : `${title} at ${merchant}`,
    summary,
    proof,
    countries,
    ...more,
  });
const code = (coupon: string, pct?: number): Rest => ({ coupon, pct });
const ID_ME =
  "Open the page.\nVerify your status.\nUse the code or price you get at the checkout.";
const SIGN_UP =
  "Open the site.\nSign up for the emails.\nUse the code from the email at the checkout.";

// Food and drink
at("Peet's Coffee", "https://www.peets.com/pages/peetnik-rewards", "food");
add(
  "peets-gift-sub",
  "coupon",
  "25% off gift subscriptions",
  "A code from Peet's own page takes 25% off coffee gift subscriptions.",
  "25% Off Gift Subscriptions with Code GIFTSUB25",
  code("GIFTSUB25", 25),
);
add(
  "peets-holiday",
  "coupon",
  "25% off Holiday Blend",
  "A code from Peet's own page takes 25% off its Holiday Blend coffee.",
  "25% Off Holiday Blend with code HOLIDAY",
  code("HOLIDAY", 25),
);
add(
  "peets-new-sub",
  "subscription_discount",
  "30% off new coffee subscriptions",
  "New coffee subscriptions cost 30% less.",
  "30% off New Subscriptions",
  { pct: 30, subscription: true },
);
add(
  "peets-email",
  "percentage",
  "10% off and free shipping for email subscribers",
  "People who join the email list get 10% off and free shipping.",
  "10% off \\+ free shipping for email subscribers",
  { pct: 10, redeem: SIGN_UP },
);
at("Ghirardelli", "https://www.ghirardelli.com/", "food");
add(
  "ghirardelli-merry",
  "coupon",
  "20% off chocolate sitewide",
  "A holiday code takes 20% off the whole online shop. Sale items are excluded.",
  "20% OFF SITEWIDE Use code: MERRY20",
  { ...code("MERRY20", 20), terms: "Sale items are excluded." },
);
at("Godiva", "https://www.godiva.com/", "food");
add(
  "godiva-friends",
  "coupon",
  "20% off chocolate with the friends and family code",
  "A code from Godiva's own page takes 20% off sitewide.",
  "20% Off Sitewide with Code: FRIENDS",
  code("FRIENDS", 20),
);
add(
  "godiva-ship50",
  "coupon",
  "Free standard shipping from $50",
  "A code removes the standard shipping cost on orders of $50 or more.",
  "Free Standard Shipping on Orders \\$50\\+ Code: FREESHIP50",
  code("FREESHIP50"),
);
at("Harry & David", "https://www.harryanddavid.com/", "food");
add(
  "harry-club",
  "coupon",
  "Up to $100 off gift clubs",
  "One code takes $100 off gift clubs from $399, $75 off from $299 or $50 off from $199.",
  "Use code CLUB for \\$100 off",
  code("CLUB"),
);
at("Lavazza", "https://www.lavazzausa.com/en-us/", "food");
add(
  "lavazza-27",
  "percentage",
  "27% off selected coffee",
  "The end of year sale takes 27% off selected coffee. A canister comes free from $127.",
  "27% OFF select coffee",
  { pct: 27 },
);
at("Death Wish Coffee", "https://www.deathwishcoffee.com/", "food");
add(
  "deathwish-kit",
  "free_with_purchase",
  "Free welcome kit with a coffee subscription",
  "A new coffee subscription comes with a welcome kit that the shop values at $50.",
  "START A SUBSCRIPTION \\+ GET A FREE WELCOME KIT",
  { subscription: true },
);
add(
  "deathwish-bundle",
  "bundle",
  "Up to 15% off coffee bundles",
  "Coffee bundles cost up to 15% less than single bags.",
  "Bundle & Save Up to 15% Off",
);
at("DAVIDsTEA", "https://davidstea.com/", "food", ["CA"]);
add(
  "davidstea-boxing",
  "percentage",
  "Up to 70% off tea sitewide",
  "The Boxing Day sale takes up to 70% off loose leaf tea, matcha and teaware.",
  "UP TO 70% OFF SITEWIDE",
);
at("Wendy's", "https://www.wendys.com/rewards", "food");
add(
  "wendys-rewards",
  "limited_promotion",
  "Points for free food with Wendy's Rewards",
  "A free programme. Orders earn points, and points buy menu items.",
  "Wendy's Rewards|stack your Rewards",
  {
    redeem:
      "Make a free account.\nScan your code when you order.\nSwap points for food.",
  },
);
at("Costa Coffee", "https://www.costa.co.uk/costa-club", "food", ["GB"]);
add(
  "costa-club",
  "limited_promotion",
  "Free drinks with Costa Club beans",
  "A free app programme. Every scan earns beans, and beans buy drinks.",
  "Swap Beans for free drinks",
  {
    redeem:
      "Get the Costa app.\nScan it with every purchase.\nSwap your beans for a drink.",
  },
);
at("illy", "https://www.illy.com/en-us", "food");
add(
  "illy-welcome",
  "percentage",
  "20% off the next order for new illy Lovers members",
  "People who create a free illy Lovers account get 20% off their next order.",
  "enjoy 20% off your next purchase on illy.com",
  { pct: 20 },
);

// Beauty and health
at("Clinique", "https://www.clinique.com/", "beauty");
add(
  "clinique-25",
  "percentage",
  "25% off sitewide",
  "Clinique takes 25% off its whole online shop. Exclusions apply.",
  "25% off sitewide",
  { pct: 25 },
);
add(
  "clinique-sets",
  "percentage",
  "30% off gift sets",
  "Gift sets cost 30% less while they last.",
  "30% off gift sets",
  { pct: 30 },
);
at("tarte cosmetics", "https://tartecosmetics.com/", "beauty");
add(
  "tarte-first",
  "percentage",
  "15% off the first order",
  "New members get 15% off their first order.",
  "15% off 1st (order|purchase)",
  { pct: 15, redeem: SIGN_UP },
);
at("bareMinerals", "https://www.bareminerals.com/", "beauty");
add(
  "bare-first",
  "percentage",
  "15% off the first order",
  "People who sign up for the emails get 15% off their first order.",
  "15% OFF YOUR FIRST ORDER",
  { pct: 15, redeem: SIGN_UP },
);
at("e.l.f. Cosmetics", "https://www.elfcosmetics.com/", "beauty");
add(
  "elf-first",
  "percentage",
  "15% off the first purchase",
  "New customers get 15% off their first purchase.",
  "15% off First Purchase",
  { pct: 15, redeem: SIGN_UP },
);
add(
  "elf-gift",
  "free_with_purchase",
  "Free full-size product with orders from $35",
  "Orders of $35 or more include one full-size product at no cost. No code is needed.",
  "full-size product with \\$35\\+ purchase",
);
at("Dermstore", "https://www.dermstore.com/", "beauty");
add(
  "dermstore-app",
  "percentage",
  "15% off the first app order",
  "The first order in the Dermstore app costs 15% less.",
  "15% off First App Order",
  { pct: 15 },
);
add(
  "dermstore-ship",
  "coupon",
  "Free 2-day shipping from $150",
  "A code gives free 2-day shipping on orders of $150 or more.",
  "Free 2-Day Shipping when you spend \\$150\\+ with code SHIP",
  code("SHIP"),
);
at("LOOKFANTASTIC", "https://www.lookfantastic.com/", "beauty", ["GB"]);
add(
  "lookfantastic-treat",
  "coupon",
  "Up to 20% off selected beauty",
  "A code takes up to 20% off selected products.",
  "UP TO 20% OFF SELECTED \\| USE CODE: TREAT",
  code("TREAT"),
);
at("Myprotein UK", "https://www.myprotein.com/", "health", ["GB"]);
add(
  "myprotein-boxing",
  "percentage",
  "30% off almost everything",
  "The Boxing Day sale takes 30% off almost all sports nutrition.",
  "30% OFF ALMOST EVERYTHING",
  { pct: 30 },
);
at("Myprotein US", "https://us.myprotein.com/", "health");
add(
  "myprotein-us-first",
  "percentage",
  "Extra 5% off the first order",
  "People who sign up for the newsletter get an extra 5% off their first order.",
  "extra 5% off your first order",
  { pct: 5, redeem: SIGN_UP },
);
at("Swanson Vitamins", "https://www.swansonvitamins.com/", "health");
add(
  "swanson-sub",
  "subscription_discount",
  "40% off Swanson products with a subscription",
  "Swanson brand vitamins cost 40% less with a subscription.",
  "Subscribe to save 40% off Swanson Brand",
  { pct: 40, subscription: true },
);
at("GNC", "https://www.gnc.com/", "health");
add(
  "gnc-bogo",
  "bundle",
  "Buy one, get one 50% off on GNC brands",
  "The second product of a GNC brand costs half.",
  "BOGO 50% Off All GNC Brands",
);

// Pets
at("PetSmart", "https://www.petsmart.com/", "other");
add(
  "petsmart-autoship",
  "subscription_discount",
  "35% off the first Autoship order",
  "The first automatic delivery costs 35% less, and later ones 5% less.",
  "35% OFF first order & 5% OFF future orders",
  { pct: 35, subscription: true },
);

// Clothes, shoes and accessories
at(
  "Timberland",
  "https://www.timberland.com/en-us/customer-care/promotions-and-discounts/student-discount",
  "fashion",
);
add(
  "timberland-student",
  "student",
  "10% off for college students at Timberland",
  "A code for one order after a check by SheerID. A new code is possible every 30 days.",
  "Take 10% off your order",
  { pct: 10, student: true, eligibility: "College students.", redeem: ID_ME },
);
at("Vans Greece", "https://www.vans.com/el-gr/student-discount", "fashion", [
  "GR",
]);
add(
  "vans-student",
  "student",
  "10% off for students at Vans",
  "Students get a 10% code through UNiDAYS.",
  "10% student discount",
  { pct: 10, student: true, eligibility: "Students with a UNiDAYS account." },
);
at("Madewell", "https://www.madewell.com/", "fashion");
add(
  "madewell-newyear",
  "coupon",
  "Extra 30% to 50% off sale styles",
  "A code lowers sale prices by another 30% to 50%, online and in stores.",
  "Extra 30%-50% off Sale[\\s\\S]{0,260}?Use code NEWYEAR",
  code("NEWYEAR"),
);
at("Timex", "https://timex.com/", "fashion");
add(
  "timex-jolly",
  "coupon",
  "25% off selected watches",
  "A code takes 25% off selected Timex watches.",
  "25% Off Select Use Code: JOLLY25",
  code("JOLLY25", 25),
);
at("Skechers", "https://www.skechers.com/", "fashion");
add(
  "skechers-pickup",
  "coupon",
  "15% off orders collected in a store",
  "A code takes 15% off when you order online and collect in a store.",
  "15% off BOPIS Orders Code: PICKUP",
  code("PICKUP", 15),
);
at("Crocs", "https://www.crocs.com/", "fashion");
add(
  "crocs-30",
  "fixed",
  "$30 off orders of $100",
  "Winter favourites get $30 off a $100 order. The cart applies it.",
  "Get \\$30 Off \\$100",
);
add(
  "crocs-club",
  "percentage",
  "15% off the next purchase for Crocs Club members",
  "The club is free, and new members get 15% off their next purchase.",
  "Join Crocs Club & Get 15% off",
  { pct: 15 },
);
at("American Eagle", "https://www.ae.com/us/en", "fashion");
add(
  "ae-wrap",
  "percentage",
  "30% to 40% off everything",
  "The sale covers jeans and new arrivals too. Exclusions apply.",
  "30-40 % OFF EVERYTHING",
);
at("Lands' End", "https://www.landsend.com/", "fashion");
add(
  "landsend-first",
  "percentage",
  "50% off the first order",
  "People who sign up for the emails get 50% off their first order.",
  "Enjoy 50% off your first order",
  { pct: 50, redeem: SIGN_UP },
);
add(
  "landsend-winter",
  "percentage",
  "Up to 75% off in the Winter's End sale",
  "New markdowns on clothes, outerwear and home goods.",
  "Winter's End Savings Event! Sale up to 75% off",
);
at("Eddie Bauer", "https://www.eddiebauer.com/", "fashion");
add(
  "eddie-clearance",
  "percentage",
  "Extra 50% off clearance",
  "Clearance prices fall by another 50%.",
  "Extra 50% Off Clearance",
  { pct: 50 },
);
at("J.Crew", "https://www.jcrew.com/", "fashion");
add(
  "jcrew-coat",
  "fixed",
  "$25 off for a donated coat",
  "Give a worn coat in a store and get $25 off a purchase of $125 or more.",
  "\\$25 off your next purchase of \\$125",
);
at("J.Crew Factory", "https://factory.jcrew.com/", "fashion");
add(
  "jcrewfactory-clearance",
  "percentage",
  "Extra 70% off clearance",
  "Clearance prices at J.Crew Factory fall by another 70%.",
  "Extra 70% off clearance",
  { pct: 70 },
);
at("Reebok", "https://www.reebok.com/", "fashion");
add(
  "reebok-wrap",
  "percentage",
  "Up to 50% off in the Wrap-Up Event",
  "Lower prices on shoes and clothing.",
  "Wrap-Up Event[\\s\\S]{0,40}?Shop Up to 50% Off",
);
at("Travelpro", "https://travelpro.com/", "travel");
add(
  "travelpro-first",
  "percentage",
  "10% off the first luggage order",
  "People who sign up for the emails get 10% off their first order.",
  "Unlock 10% off your first order",
  { pct: 10, redeem: SIGN_UP },
);
add(
  "travelpro-sale",
  "percentage",
  "Up to 50% off selected luggage",
  "Lower prices on selected suitcases and backpacks.",
  "Up to 50% off select styles",
);
at("Zenni Optical", "https://www.zennioptical.com/", "fashion");
add(
  "zenni-winter",
  "percentage",
  "Up to 50% off more than 500 glasses frames",
  "No code is needed. The sale ends on 17 January.",
  "UP TO 50% OFF 500\\+ frame styles",
  { expires: "2027-01-18T05:00:00Z" },
);

// Home
at("Ruggable", "https://ruggable.com/", "home-garden");
add(
  "ruggable-two",
  "coupon",
  "15% off two or more rugs",
  "A code takes 15% off when the cart holds at least two rugs.",
  "Get 15% Off \\| Code BUY2GET15",
  code("BUY2GET15", 15),
);
add(
  "ruggable-first",
  "percentage",
  "10% off the first rug order",
  "People who join the email list get 10% off their first order.",
  "RECEIVE 10% OFF YOUR FIRST ORDER",
  { pct: 10, redeem: SIGN_UP },
);
at("iRobot", "https://www.irobot.com/", "home-garden");
add(
  "irobot-save20",
  "coupon",
  "20% off all Roomba accessories",
  "A code takes 20% off every accessory.",
  "20% off all accessories \\| with promo code SAVE20",
  code("SAVE20", 20),
);
add(
  "irobot-first",
  "percentage",
  "10% off the first purchase",
  "People who sign up for the emails get 10% off their first purchase.",
  "Sign up for 10% off your first purchase",
  { pct: 10, redeem: SIGN_UP },
);
at("Lodge Cast Iron", "https://www.lodgecastiron.com/", "home-garden");
add(
  "lodge-enamel",
  "coupon",
  "20% off enamel cookware",
  "A code takes 20% off winter enamel cookware.",
  "Use code: ENAMEL20",
  code("ENAMEL20", 20),
);
at("Le Creuset", "https://www.lecreuset.com/", "home-garden");
add(
  "lecreuset-mugs",
  "free_with_purchase",
  "Two free mugs with orders from $250",
  "Orders of $250 or more include two Holly Collection mugs until 31 December.",
  "Free Set of 2 Holly Collection Mugs with \\$250 purchase",
  { expires: "2027-01-01T05:00:00Z" },
);
at("Burrow", "https://burrow.com/", "home-garden");
add(
  "burrow-newyear",
  "percentage",
  "Up to 45% off sofas and furniture",
  "The New Year's sale covers the whole site.",
  "NEW YEAR’S SALE: Up to 45% off sitewide",
);
add(
  "burrow-warehouse",
  "percentage",
  "Up to 70% off in the warehouse sale",
  "Deeper discounts on furniture that leaves the warehouse.",
  "up to 70% off",
);
at("Parachute", "https://parachutehome.com/", "home-garden");
add(
  "parachute-bundle",
  "bundle",
  "15% off bedding and bath bundles",
  "Bundles of bedding or towels cost 15% less.",
  "15% off Bedding Bundles",
  { pct: 15 },
);
at("Boll & Branch", "https://www.bollandbranch.com/", "home-garden");
add(
  "bollbranch-first",
  "percentage",
  "20% off the first bedding order",
  "People who sign up for the emails get 20% off their first purchase.",
  "20% off your first purchase",
  { pct: 20, redeem: SIGN_UP },
);
at("Crate & Barrel", "https://www.crateandbarrel.com/", "home-garden");
add(
  "crate-christmas",
  "percentage",
  "Up to 50% off Christmas decorations",
  "Lower prices on ornaments and other festive items.",
  "Up to 50% off Christmas Decor",
);
at("Casper", "https://casper.com/", "home-garden");
add(
  "casper-holiday",
  "percentage",
  "Up to 25% off mattresses and bedding",
  "The holiday sale covers the whole site.",
  "Save up to 25% sitewide",
);
at("Casper", "https://casper.com/pages/military-discount", "home-garden");
add(
  "casper-military",
  "percentage",
  "Extra 5% off for military members",
  "An extra 5% off everything after a check of the status.",
  "Extra 5% off everything",
  {
    pct: 5,
    eligibility:
      "Active duty, retired and veteran military members, spouses and family.",
    terms:
      "Original sale products are excluded. Cannot be combined with other discounts.",
    redeem: ID_ME,
  },
);
at("Purple", "https://purple.com/", "home-garden");
add(
  "purple-winter",
  "fixed",
  "Up to $600 off a mattress and base",
  "The winter sale lowers sets of a mattress and a base by up to $600.",
  "Up to \\$600 off a mattress \\+ base",
);
at("Purple", "https://purple.com/military-discount", "home-garden");
add(
  "purple-military",
  "percentage",
  "10% off for military members",
  "A code for 10% off arrives by email after a check of the status.",
  "Military members get 10% off",
  {
    pct: 10,
    eligibility:
      "Active, reservist, retired and veteran military members, spouses and dependents.",
    redeem: ID_ME,
  },
);
at(
  "Brooklyn Bedding",
  "https://brooklynbedding.com/pages/military-discount",
  "home-garden",
);
add(
  "brooklyn-winter",
  "coupon",
  "25% off mattresses sitewide",
  "A code takes 25% off the whole site.",
  "25% off sitewide. Use Promo Code: WINTER25",
  code("WINTER25", 25),
);
add(
  "brooklyn-military",
  "percentage",
  "Extra 5% off and free shipping for military members",
  "Applied to the whole order after a check of the status.",
  "additional 5% off & free shipping",
  { pct: 5, eligibility: "Military members.", redeem: ID_ME },
);
at(
  "Helix Sleep",
  "https://helixsleep.com/pages/military-discount",
  "home-garden",
);
add(
  "helix-military",
  "percentage",
  "27% off for military members",
  "A code for one order after a check by ID.me.",
  "27% OFF discount code",
  {
    pct: 27,
    eligibility:
      "Active duty military members, veterans, military spouses and family.",
    redeem: ID_ME,
  },
);
at(
  "Bear Mattress",
  "https://www.bearmattress.com/pages/military-discount",
  "home-garden",
);
add(
  "bear-military",
  "percentage",
  "40% off sitewide for military members",
  "A higher discount than the public sale, after a check by ID.me.",
  "Get 40% Off Sitewide",
  {
    pct: 40,
    eligibility: "People who can verify their status with ID.me.",
    redeem: ID_ME,
  },
);
add(
  "bear-eoy",
  "percentage",
  "35% off and a free sheet set",
  "The end of year sale is open to everyone.",
  "Get 35% Off \\+ FREE Sheet Set",
  { pct: 35 },
);
at("Leesa", "https://www.leesa.com/pages/military-discount", "home-garden");
add(
  "leesa-heroes",
  "fixed",
  "$75 off mattresses for military members and other heroes",
  "A code for $75 off a mattress after a check of the status. Studio and Kids mattresses are excluded.",
  "HEROES GET \\$75 OFF",
  {
    redeem: ID_ME,
    eligibility:
      "Current, veteran and retired military members and the other groups listed on the page.",
  },
);
add(
  "leesa-holiday",
  "percentage",
  "20% off mattresses",
  "The holiday sale is open to everyone.",
  "Holiday Sale: 20% Off Mattresses",
  { pct: 20 },
);
at("Nectar", "https://www.nectarsleep.com/l/military-discount", "home-garden");
add(
  "nectar-military",
  "percentage",
  "Extra 5% off for military members",
  "An extra 5% off on top of the best public offer.",
  "extra 5% off our best onsite offer",
  {
    pct: 5,
    eligibility: "Active, reservist, retired and veteran military members.",
    redeem: ID_ME,
  },
);
at(
  "Avocado Green Mattress",
  "https://www.avocadogreenmattress.com/pages/service-discounts",
  "home-garden",
);
add(
  "avocado-service",
  "fixed",
  "$75 off orders over $1,000 for service members",
  "For nurses, doctors, military members and other groups listed on the page.",
  "additional \\$75 off orders over \\$1000",
  {
    eligibility: "Verified service members. The page lists the groups.",
    redeem: ID_ME,
  },
);
at("IKEA US", "https://www.ikea.com/us/en/ikea-family/", "home-garden");
add(
  "ikea-us-family",
  "limited_promotion",
  "$20 off the first store purchase with IKEA Family",
  "Membership is free and includes coffee or tea on each visit and a birthday surprise.",
  "\\$20 off your first in-store purchase",
);
at("IKEA UK", "https://www.ikea.com/gb/en/ikea-family/", "home-garden", ["GB"]);
add(
  "ikea-uk-sale",
  "percentage",
  "Up to 50% off hundreds of products",
  "The winter sale at IKEA in the United Kingdom.",
  "up to 50% off hundreds of products",
);

// Electronics
at("Anker", "https://www.anker.com/", "electronics");
add(
  "anker-first",
  "percentage",
  "15% off the first purchase",
  "People who sign up for the emails get 15% off their first purchase.",
  "15% Off Your First Purchase",
  { pct: 15, redeem: SIGN_UP },
);
at("soundcore", "https://www.soundcore.com/", "electronics");
add(
  "soundcore-xmas",
  "percentage",
  "Up to 50% off headphones and speakers",
  "Holiday prices with free gifts and bundles until 27 December.",
  "Up to 50% Off Find something for everyone",
  { expires: "2026-12-28T08:00:00Z" },
);
at("Breville", "https://www.breville.com/en-us", "electronics");
add(
  "breville-jet",
  "fixed",
  "$200 off the Oracle Jet espresso machine",
  "Breville lowered the price from $1,999.95 to $1,799.95.",
  "\\$200 OFF the Oracle® Jet the Oracle® Jet , \\$1,999\\.95 the Oracle® Jet , \\$1,799\\.95",
  { price: "1799.95", original: "1999.95", currency: "USD" },
);
at("Logitech G", "https://www.logitechg.com/en-us", "electronics");
add(
  "logitechg-refurb",
  "percentage",
  "Up to 50% off refurbished gaming gear",
  "Refurbished mice, keyboards and headsets from Logitech G.",
  "UP TO 50% OFF. Shop refurbished",
);
add(
  "logitechg-bogo",
  "bundle",
  "Buy one, get one 30% off",
  "The second product in the holiday offer costs 30% less.",
  "BOGO 30% OFF",
);
at(
  "Logitech",
  "https://www.logitech.com/en-us/promo/student-discount.html",
  "electronics",
);
add(
  "logitech-first",
  "percentage",
  "15% off the next order",
  "People who sign up for the emails get 15% off.",
  "SIGN UP FOR 15% OFF YOUR NEXT ORDER",
  { pct: 15, redeem: SIGN_UP },
);
at("Razer", "https://www.razer.com/education", "electronics");
add(
  "razer-edu",
  "student",
  "Up to 15% off Razer gear for students",
  "15% off peripherals, gear and accessories, 10% off PC parts, and 5% off chairs and laptops.",
  "15% OFF Razer Peripherals",
  {
    student: true,
    eligibility:
      "Students, teachers and staff of schools in the countries on the page.",
    redeem: ID_ME,
  },
);
at("Govee", "https://us.govee.com/", "electronics");
add(
  "govee-first",
  "fixed",
  "$5 off the first order",
  "People who sign up for the emails get $5 off their first order.",
  "\\$5 off your first order when you subscribe",
  { redeem: SIGN_UP },
);
at("Jackery", "https://www.jackery.com/", "electronics");
add(
  "jackery-refurb",
  "percentage",
  "Up to 60% off refurbished power stations",
  "The shop shows each discount next to the refurbished product.",
  "60% OFF Explorer 2000 Plus \\(Refurbished\\)",
);
at("EcoFlow", "https://www.ecoflow.com/us", "electronics");
add(
  "ecoflow-join",
  "percentage",
  "5% off for new EcoFlow members",
  "People who join get 5% off and more coupons.",
  "Join now for 5% off",
  { pct: 5 },
);
at("BLUETTI", "https://www.bluettipower.com/", "electronics");
add(
  "bluetti-first",
  "percentage",
  "5% off the first order",
  "People who sign up for the emails get 5% off their first order.",
  "5% off your first order",
  { pct: 5, redeem: SIGN_UP },
);

// Photo and print
at("Shutterfly", "https://www.shutterfly.com/deals/special-offers/", "design");
const SUNDAY = "2026-12-28T05:00:00Z";
add(
  "shutterfly-50",
  "percentage",
  "50% off almost everything",
  "Photo gifts, cards and prints until 27 December.",
  "50% Off Almost Everything • Ends Sun, Dec 27",
  { pct: 50, expires: SUNDAY },
);
add(
  "shutterfly-books",
  "coupon",
  "50% off photo books, pages and upgrades",
  "A code that is valid until 27 December.",
  "Photo Books, Pages, and Upgrades • Code: PBDEAL • Ends Sun, Dec 27",
  { ...code("PBDEAL", 50), expires: SUNDAY },
);
add(
  "shutterfly-calendar",
  "coupon",
  "Buy two calendars and get one free",
  "A code that is valid until 27 December.",
  "Get 1 FREE Calendars • Code: CALDEAL • Ends Sun, Dec 27",
  { ...code("CALDEAL"), expires: SUNDAY },
);
add(
  "shutterfly-prints",
  "coupon",
  "Free photo prints, pay only shipping",
  "A code that is valid until 1 January. Shipping is not included.",
  "Code: MOMENTS • Ends Fri, Jan 1",
  {
    ...code("MOMENTS"),
    expires: "2027-01-02T05:00:00Z",
    terms: "You pay the shipping.",
  },
);
add(
  "shutterfly-ship",
  "coupon",
  "Free shipping from $99",
  "A code removes the shipping cost on orders of $99 or more.",
  "FREE Shipping on Orders \\$99\\+ • Code: SHIP99",
  code("SHIP99"),
);
at("Mixbook", "https://www.mixbook.com/", "design");
add(
  "mixbook-jolly",
  "coupon",
  "Up to 55% off photo books and calendars",
  "A code lowers almost everything in the shop.",
  "up to 55% off almost everything code: JOLLY55",
  code("JOLLY55"),
);
at("CanvasPop", "https://www.canvaspop.com/", "design");
add(
  "canvaspop-55",
  "percentage",
  "55% off custom canvas prints",
  "Prints of your own photos cost 55% less.",
  "Get 55% off custom prints",
  { pct: 55 },
);
at("MOO", "https://www.moo.com/us/", "business");
add(
  "moo-first",
  "percentage",
  "20% off the first print order",
  "For orders of $40 or more after signing up for the emails.",
  "20% off your first order when you spend \\$40",
  { pct: 20, redeem: SIGN_UP },
);

// Hosting
at("Hostinger", "https://www.hostinger.com/coupons", "hosting", undefined);
add(
  "hostinger-coupon",
  "coupon",
  "Up to 80% off web hosting",
  "The page of the company itself lists the code. Prices rise at the renewal.",
  "'COUPONSPAGE' coupon applied",
  { ...code("COUPONSPAGE"), subscription: true, renews: true },
);
at("DreamHost", "https://www.dreamhost.com/", "hosting", undefined);
add(
  "dreamhost-remixer",
  "free_trial",
  "30 days of the Remixer website builder",
  "A trial without a credit card.",
  "free for 30 days, no credit card required",
  { card: false },
);

// Travel
at("Amtrak", "https://www.amtrak.com/student-discount", "travel");
add(
  "amtrak-kids",
  "percentage",
  "Half price for children on Amtrak trains",
  "Children from 2 to 12 travel at half price every day.",
  "Children 2 through 12 years old ride half-price every day",
  { pct: 50, eligibility: "Children aged 2 to 12 who travel with an adult." },
);
add(
  "amtrak-seniors",
  "percentage",
  "10% off Amtrak trains for older travellers",
  "Older travellers save 10% on most tickets. The page gives the age limit.",
  "Seniors Save 10%",
  { pct: 10, eligibility: "Older travellers. The page gives the age limit." },
);
at("Contiki", "https://www.contiki.com/en-us/deals", "travel");
add(
  "contiki-15",
  "coupon",
  "15% off group trips for young adults",
  "A code on Contiki's own deals page takes 15% off a trip.",
  "get 15% off with promocode SPENDSAVE15",
  code("SPENDSAVE15", 15),
);
add(
  "contiki-past",
  "percentage",
  "5% off for returning Contiki travellers",
  "People who travelled with Contiki before get 5% off their next trips.",
  "You’ll get 5% off next time",
  { pct: 5, eligibility: "People who travelled with Contiki before." },
);
at("Trafalgar", "https://www.trafalgar.com/en-us/deals", "travel");
add(
  "trafalgar-past",
  "percentage",
  "Extra 5% off tours for past guests",
  "Can be combined with most other offers.",
  "extra 5% discount on their next trip",
  { pct: 5, eligibility: "People who travelled with Trafalgar before." },
);
at("REI", "https://www.rei.com/membership", "travel");
add(
  "rei-first",
  "percentage",
  "15% off one REI Co-op item",
  "People who sign up for the emails get 15% off one item of the store brand.",
  "Get 15% off one REI Co-op brand item",
  { pct: 15, redeem: SIGN_UP },
);

// Museums with free entry
const free: Rest = { price: "0", currency: "USD", permanent: true };
const museum = (
  id: string,
  name: string,
  page: string,
  city: string,
  country: string,
  proof: string,
  note = "Some special exhibitions cost extra.",
) => {
  at(name.replace(/^the /, ""), page, "entertainment", [country]);
  add(
    id,
    "free_product",
    `Free entry to ${name}`,
    `General admission to this museum in ${city} costs nothing. ${note}`,
    proof,
    {
      ...free,
      currency: country === "GB" ? "GBP" : "USD",
      tags: ["museum", city.toLowerCase()],
      redeem:
        "Check the opening hours on the page.\nBook a free ticket if the page asks for one.",
    },
  );
};
museum(
  "museum-getty",
  "the Getty Center",
  "https://www.getty.edu/visit/center/",
  "Los Angeles",
  "US",
  "Admission is free",
  "A free timed ticket is needed, and parking costs extra.",
);
museum(
  "museum-hammer",
  "the Hammer Museum",
  "https://hammer.ucla.edu/visit",
  "Los Angeles",
  "US",
  "Free Admission at the Hammer Museum",
  "",
);
museum(
  "museum-broad",
  "The Broad",
  "https://www.thebroad.org/visit",
  "Los Angeles",
  "US",
  "General Admission is Always Free",
);
museum(
  "museum-cma",
  "the Cleveland Museum of Art",
  "https://www.clevelandart.org/visit",
  "Cleveland",
  "US",
  "always free",
);
museum(
  "museum-ncma",
  "the North Carolina Museum of Art",
  "https://ncartmuseum.org/visit/plan-your-visit/",
  "Raleigh",
  "US",
  "[Aa]dmission[^.]{0,80} free|[Ff]ree admission",
);
museum(
  "museum-nelson",
  "the Nelson-Atkins Museum of Art",
  "https://www.nelson-atkins.org/plan-your-visit/",
  "Kansas City",
  "US",
  "[Aa]dmission[^.]{0,60} free|[Ff]ree (general )?admission|free every day",
);
museum(
  "museum-scotland",
  "the National Museum of Scotland",
  "https://www.nms.ac.uk/national-museum-of-scotland/plan-your-visit",
  "Edinburgh",
  "GB",
  "Free entry, charges for some special exhibitions",
);
museum(
  "museum-science",
  "the Science Museum",
  "https://www.sciencemuseum.org.uk/visit",
  "London",
  "GB",
  "Free entry Open daily",
  "The museum recommends a free ticket in advance.",
);
museum(
  "museum-nhm",
  "the Natural History Museum",
  "https://www.nhm.ac.uk/visit.html",
  "London",
  "GB",
  "Book a free entry ticket",
);

export { STORE_OFFERS };
