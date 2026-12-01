// Aflak Restaurant – shared checklist content.
// Used by the web app AND by the PDF generator (keep valid JSON after the "=" sign).
window.AFLAK_DATA = {
  "checklists": [
    {
      "id": "opening",
      "title": "Opening",
      "fullTitle": "Opening Checklist – Front of House & Manager",
      "intro": "Before the first customer. Manager on duty walks the restaurant and ticks each line.",
      "sections": [
        {"name": "Building & safety", "tasks": [
          ["op1", "Check for break-in, leaks or pests overnight; report anything at once", "Manager"],
          ["op2", "AC, lights, signboard, TV/music on; entrance and glass doors clean, no litter outside", "Manager"],
          ["op3", "Fire extinguisher in place, emergency exit clear, first-aid box stocked", "Manager"]
        ]},
        {"name": "Team", "tasks": [
          ["op4", "All staff present on time – mark attendance", "Manager"],
          ["op5", "Uniforms clean, caps/hairnets on, nails short, valid health cards", "Manager"],
          ["op6", "5-minute team huddle: specials, items not available, today's target, one service tip", "Manager"]
        ]},
        {"name": "Dining area", "tasks": [
          ["op7", "Floor swept and mopped; tables and chairs wiped and sanitised", "Waiter / Cleaner"],
          ["op8", "Every table: clean menu, Google review QR card, tissues, condiments filled", "Waiter"],
          ["op9", "Washroom clean: soap, tissue, bin emptied, no smell", "Cleaner"],
          ["op10", "Water, glasses and drinks fridge stocked and cold", "Waiter"]
        ]},
        {"name": "Counter, orders & online", "tasks": [
          ["op11", "Cash float counted and noted", "Cashier"],
          ["op12", "Card machine on, spare paper roll, POS working", "Cashier"],
          ["op13", "Delivery app tablet ON and online; sold-out items switched off", "Cashier"],
          ["op14", "WhatsApp: reply to all overnight messages and orders", "Manager"],
          ["op15", "Google: reply to every new review (good and bad)", "Manager"],
          ["op16", "Takeaway packaging stocked: boxes, foil, bags, spoons, sauce cups", "Waiter"]
        ]}
      ]
    },
    {
      "id": "kitchen",
      "title": "Kitchen",
      "fullTitle": "Kitchen Checklist – Opening, Prep, Service & Closing",
      "intro": "Head chef is responsible. Record fridge and freezer readings twice a day in the Temperature Log.",
      "sections": [
        {"name": "Opening", "tasks": [
          ["k1", "Hand-wash sink ready: soap, paper towels, hot water", "Head Chef"],
          ["k2", "Fridge & freezer temperatures checked and logged", "Chef"],
          ["k3", "No signs of pests (droppings, cockroaches) – report immediately", "Chef"],
          ["k4", "Gas: no smell, hoses OK; exhaust hood ON before lighting stoves", "Chef"],
          ["k5", "Tandoor / BBQ grill cleaned and lit; enough charcoal for the day", "Tandoor"],
          ["k6", "Deliveries checked: chilled 5°C or colder, frozen hard, dates OK – reject bad stock", "Chef"],
          ["k7", "Fresh sanitiser made; colour boards in place (red raw meat, green veg, white cooked)", "Chef"]
        ]},
        {"name": "Prep", "tasks": [
          ["k8", "Prep done: onion, tomato, ginger-garlic paste, green chilli, coriander", "Prep"],
          ["k9", "Chicken / mutton / BBQ marinated and labelled with date", "Chef"],
          ["k10", "Dough ready for naan / roti (and puri on breakfast days)", "Tandoor"],
          ["k11", "Daal, rice and gravies made and TASTED by head chef before service", "Head Chef"],
          ["k12", "All prepped items covered, labelled (name + date), first-in-first-out", "Chef"]
        ]},
        {"name": "During service", "tasks": [
          ["k13", "Hot food kept at 63°C or hotter – check every 2 hours", "Chef"],
          ["k14", "Karahi / BBQ cooked through: 75°C in the centre – spot check with probe", "Chef"],
          ["k15", "Every plate checked at the pass: portion, garnish, clean rim", "Head Chef"],
          ["k16", "Food out within 15–20 min of order (tell waiter if karahi needs longer)", "Head Chef"],
          ["k17", "Clean as you go; wash hands after raw meat, bins, phone, money", "All kitchen"],
          ["k18", "Tell the counter as soon as an item runs out (switch off on apps)", "Chef"]
        ]},
        {"name": "Closing", "tasks": [
          ["k19", "Leftovers cooled within 2 hours, covered, labelled, refrigerated – or thrown and logged as waste", "Chef"],
          ["k20", "Evening fridge & freezer temperatures logged", "Chef"],
          ["k21", "Stoves, grill, tandoor, worktops cleaned; floor scrubbed; drains cleared", "Kitchen team"],
          ["k22", "Exhaust filters wiped; bins emptied and bin area washed", "Cleaner"],
          ["k23", "Knives, boards, pots washed, sanitised and stored dry", "Kitchen team"],
          ["k24", "Gas valves CLOSED; tandoor safe", "Head Chef"],
          ["k25", "Tomorrow's prep list written; low stock reported", "Head Chef"]
        ]}
      ]
    },
    {
      "id": "service",
      "title": "Service",
      "fullTitle": "Customer Service Standards – the Aflak way",
      "intro": "Manager watches lunch and dinner service and ticks each standard that was met for most tables.",
      "sections": [
        {"name": "Welcome", "tasks": [
          ["s1", "Every guest greeted within 30 seconds with a smile: \"Assalam-o-Alaikum, welcome to Aflak\"", "Waiter"],
          ["s2", "Seated, menu and water on the table within 2 minutes", "Waiter"],
          ["s3", "Waiter recommends 1–2 dishes (today's special, mutton karahi, BBQ platter)", "Waiter"]
        ]},
        {"name": "Order & food", "tasks": [
          ["s4", "Order taken within 5 minutes and repeated back to the guest", "Waiter"],
          ["s5", "Upsell offered: extra naan, raita/salad, lassi or drink, dessert", "Waiter"],
          ["s6", "Guest told honestly how long karahi will take", "Waiter"],
          ["s7", "Check-back within 2 minutes of food arriving: \"Is everything good?\"", "Waiter"]
        ]},
        {"name": "Bill & goodbye", "tasks": [
          ["s8", "Bill within 3 minutes of asking; checked for mistakes", "Cashier"],
          ["s9", "Happy guests asked to scan the QR card and review on Google (never offer a discount for reviews)", "Waiter"],
          ["s10", "Guests invited to save the WhatsApp number for orders and offers (only if they agree)", "Cashier"],
          ["s11", "Goodbye and thank you at the door", "All"]
        ]},
        {"name": "Problems", "tasks": [
          ["s12", "Complaint: listen, say sorry, fix it fast (replace dish / remove from bill), tell the manager", "All"],
          ["s13", "Every complaint written in the Complaint Log the same day", "Manager"]
        ]}
      ]
    },
    {
      "id": "closing",
      "title": "Closing",
      "fullTitle": "Closing Checklist – Cash, Reports & Security",
      "intro": "Manager on duty completes this before leaving, then sends the daily report on WhatsApp.",
      "sections": [
        {"name": "Money", "tasks": [
          ["c1", "Cash counted and matched with POS report; difference noted", "Manager"],
          ["c2", "Card machine settlement printed and kept with the day's papers", "Cashier"],
          ["c3", "All delivery app orders completed; tablet set OFFLINE at closing", "Cashier"],
          ["c4", "Cash locked away; float left for tomorrow", "Manager"]
        ]},
        {"name": "Reports (5 minutes)", "tasks": [
          ["c5", "Today's sales entered (by channel, bills, cash, Google review count)", "Manager"],
          ["c6", "Any complaint logged and follow-up sent", "Manager"],
          ["c7", "Kitchen checklist done; temperature log complete", "Manager"],
          ["c8", "Waste log checked – ask why if anything big was thrown", "Manager"],
          ["c9", "Daily report sent on WhatsApp", "Manager"]
        ]},
        {"name": "Building", "tasks": [
          ["c10", "Dining area cleaned, chairs up, floor mopped; washroom cleaned", "Cleaner"],
          ["c11", "Fridge doors shut properly; no food left out", "Manager"],
          ["c12", "Lights, AC, TV, signboard OFF; gas main OFF", "Manager"],
          ["c13", "Doors and windows locked; alarm / CCTV on", "Manager"]
        ]}
      ]
    }
  ],
  "recurring": [
    ["w1", "Deep clean kitchen: hood filters, behind stoves, walls", "Weekly", 7],
    ["w2", "Defrost & deep clean fridges and freezers", "Weekly", 7],
    ["w3", "Full stock count of dry goods, spices, packaging", "Weekly", 7],
    ["w4", "Compare prices of top 10 ingredients with 2 suppliers", "Weekly", 7],
    ["w5", "Team meeting (30 min): numbers, complaints, praise", "Weekly", 7],
    ["w6", "Check Google rating & photos; post one update", "Weekly", 7],
    ["m1", "Pest control visit (licensed company) – keep the report", "Monthly", 30],
    ["m2", "Fire extinguishers checked", "Monthly", 30],
    ["m3", "AC filters cleaned", "Monthly", 30],
    ["m4", "Menu review: best & worst sellers, food cost, prices", "Monthly", 30],
    ["m5", "Staff scores done and discussed one-to-one", "Monthly", 30],
    ["q1", "Exhaust duct / hood professional cleaning", "Quarterly", 90],
    ["q2", "Gas system safety check (licensed supplier)", "Quarterly", 90],
    ["q3", "Fridge / freezer technician service", "Quarterly", 90]
  ],
  "tempTypes": [
    {"id": "fridge", "name": "Fridge / chiller", "min": 0, "max": 5, "rule": "0 to 5°C"},
    {"id": "freezer", "name": "Freezer", "min": -40, "max": -18, "rule": "-18°C or colder"},
    {"id": "hot", "name": "Hot holding", "min": 63, "max": 120, "rule": "63°C or hotter"},
    {"id": "cook", "name": "Cooking (core)", "min": 75, "max": 200, "rule": "75°C or hotter in the centre"},
    {"id": "delivery", "name": "Delivery received (chilled)", "min": -5, "max": 5, "rule": "5°C or colder – else reject"}
  ],
  "tempActions": [
    "Fridge above 5°C: check door and seal, move food to another fridge, re-check in 30 min.",
    "Food above 8°C for more than 2 hours: throw it away and log it as waste.",
    "Freezer warmer than -18°C: don't refreeze thawed food; call the technician.",
    "Hot food under 63°C: reheat to 75°C once, or throw away.",
    "Delivery above 5°C: reject it and tell the supplier."
  ],
  "stockItems": [
    ["Mutton (bone-in)", "Meat", "kg"], ["Chicken (curry cut)", "Meat", "kg"], ["Chicken boneless (tikka/BBQ)", "Meat", "kg"],
    ["Beef mince (seekh kebab)", "Meat", "kg"], ["Fish", "Meat", "kg"],
    ["Yogurt / dahi", "Dairy", "kg"], ["Milk", "Dairy", "L"], ["Cream", "Dairy", "L"], ["Butter", "Dairy", "kg"], ["Paneer", "Dairy", "kg"], ["Eggs", "Dairy", "tray"],
    ["Onion", "Veg", "kg"], ["Tomato", "Veg", "kg"], ["Ginger", "Veg", "kg"], ["Garlic", "Veg", "kg"], ["Green chilli", "Veg", "kg"],
    ["Coriander / mint", "Veg", "bunch"], ["Lemon", "Veg", "kg"], ["Potato", "Veg", "kg"], ["Salad veg", "Veg", "kg"],
    ["Basmati rice", "Dry", "kg"], ["Atta (whole-wheat flour)", "Dry", "kg"], ["Maida (naan / puri flour)", "Dry", "kg"], ["Suji (halwa)", "Dry", "kg"],
    ["Chana (chickpeas)", "Dry", "kg"], ["Daal (masoor / moong / mash)", "Dry", "kg"], ["Sugar", "Dry", "kg"], ["Salt", "Dry", "kg"],
    ["Cooking oil", "Dry", "L"], ["Desi ghee", "Dry", "kg"],
    ["Red chilli powder", "Spices", "kg"], ["Haldi (turmeric)", "Spices", "kg"], ["Dhania / zeera", "Spices", "kg"], ["Garam masala", "Spices", "kg"], ["Karahi / BBQ masala", "Spices", "kg"],
    ["Soft drinks (cans)", "Drinks", "pcs"], ["Water bottles", "Drinks", "pcs"], ["Tea leaves", "Drinks", "kg"],
    ["Charcoal", "Fuel", "bag"], ["Gas cylinders (full spares)", "Fuel", "pcs"],
    ["Takeaway containers", "Packaging", "pcs"], ["Foil / cling film", "Packaging", "roll"], ["Carry bags", "Packaging", "pcs"], ["Spoons / forks", "Packaging", "pcs"], ["Tissues", "Packaging", "pack"],
    ["Dish soap / sanitiser", "Cleaning", "L"], ["Bin bags", "Cleaning", "roll"], ["Gloves / hairnets", "Cleaning", "box"]
  ],
  "expenseCats": [
    {"id": "meat", "name": "Meat & chicken", "food": true},
    {"id": "veg", "name": "Vegetables & fruit", "food": true},
    {"id": "dairy", "name": "Dairy & eggs", "food": true},
    {"id": "dry", "name": "Rice, flour, oil & spices", "food": true},
    {"id": "drinks", "name": "Drinks", "food": true},
    {"id": "fuel", "name": "Gas & charcoal", "food": false},
    {"id": "pack", "name": "Packaging", "food": false},
    {"id": "clean", "name": "Cleaning supplies", "food": false},
    {"id": "salary", "name": "Salaries & advances", "food": false},
    {"id": "rent", "name": "Rent", "food": false},
    {"id": "utility", "name": "Electricity, water, internet", "food": false},
    {"id": "apps", "name": "Delivery app fees", "food": false},
    {"id": "mkt", "name": "Marketing & printing", "food": false},
    {"id": "repair", "name": "Repairs & maintenance", "food": false},
    {"id": "other", "name": "Other", "food": false}
  ],
  "defaultDeals": [
    ["Bachelor meal (curry + rice/roti + drink)", 18],
    ["Halwa puri set", 13],
    ["Family chicken karahi deal", 59],
    ["Mutton karahi (half kg)", 55],
    ["BBQ platter", 65],
    ["Extra naan / roti", 2],
    ["Lassi / soft drink", 6],
    ["Dessert", 8]
  ],
  "bookingTypes": ["Table booking", "Catering / party tray", "Office lunch", "Pre-order takeaway", "Event"],
  "socialMetrics": [
    {"id": "gRating", "name": "Google rating", "dec": 1, "icon": "⭐"},
    {"id": "gReviews", "name": "Google reviews", "dec": 0, "icon": "📝"},
    {"id": "ig", "name": "Instagram followers", "dec": 0, "icon": "📸"},
    {"id": "tiktok", "name": "TikTok followers", "dec": 0, "icon": "🎵"},
    {"id": "fb", "name": "Facebook followers", "dec": 0, "icon": "👍"},
    {"id": "wa", "name": "WhatsApp contacts", "dec": 0, "icon": "💬"},
    {"id": "talabat", "name": "Talabat rating", "dec": 1, "icon": "🛵"},
    {"id": "keeta", "name": "Keeta rating", "dec": 1, "icon": "🛵"}
  ],
  "platforms": ["Instagram", "TikTok", "Facebook", "Google post", "WhatsApp status", "Snapchat"],
  "postTypes": ["Reel / video", "Photo post", "Story", "Carousel", "Live"],
  "contentIdeas": [
    "Karahi sizzle: close-up of mutton karahi finishing on high flame (10–15 sec, sound on)",
    "Naan slap: tandoor naan going in and coming out, puffing up",
    "Halwa puri weekend: puri puffing in oil + halwa pour, post Friday night for the weekend",
    "\"Dinner at 10 PM hits different\": late-night table shot, open-late message",
    "Meet the chef: 20-second intro of the head chef and his signature dish",
    "Marination behind the scenes: chicken tikka / BBQ being marinated in the morning",
    "Customer reaction: first bite of karahi (always ask permission first)",
    "Family deal reveal: everything that comes in the family karahi deal on one table",
    "BBQ smoke: seekh kebab and tikka on charcoal at night",
    "How we make daal tadka: tarka sizzling into the daal",
    "Price-value post: \"Full meal for AED 18\" bachelor deal (prices exactly as on the menu)",
    "Fresh delivery check: chef checking meat and veg quality at delivery",
    "Answer a question: \"Is your meat halal / how spicy is the karahi?\" as a short video",
    "Review thank-you: screenshot of a 5-star Google review with a thank-you message",
    "Tea time: doodh-patti pour in slow motion",
    "Winter BBQ night: outdoor / evening ambience with grill flames",
    "Team moment: staff saying \"Assalam-o-Alaikum, welcome to Aflak\"",
    "Catering trays: party trays packed for an order (no customer names)",
    "Before and after: raw ingredients → finished karahi in 10 seconds",
    "Poll story: \"Chicken or mutton karahi?\" to boost engagement",
    "Weekly special announcement with the price and the days it is available",
    "Clean kitchen tour: 15 seconds showing hygiene (builds trust)"
  ],
  "wasteReasons": ["Expired", "Spoiled / smell", "Over-prepared", "Burnt / cooking error", "Customer return", "Dropped / spilled", "Staff meal", "Other"],
  "channels": ["Dine-in", "Takeaway", "WhatsApp", "Talabat", "Keeta", "Careem", "noon", "Phone", "Google review", "Other"],
  "complaintTypes": ["Food taste / quality", "Cold food", "Wrong / missing item", "Slow service", "Staff behaviour", "Cleanliness", "Price / bill", "Delivery late", "Other"],
  "roles": ["Caretaker / Manager", "Head Chef", "Chef / Cook", "Tandoor / BBQ", "Prep / Helper", "Waiter", "Cashier", "Delivery Rider", "Cleaner"]
};
