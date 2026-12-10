#!/usr/bin/env python3
"""Generate a deterministic, realistic PostgreSQL seed for StockPulse.

Produces ``sql/03_seed.sql`` with:
  * 8 categories, 128 products, 650 customers
  * 5,000 orders spanning 2024-12-01 .. 2026-12-09 (2+ years)
  * ~12k order line items with generated line totals
  * a current inventory snapshot with genuine low-stock/out-of-stock cases
  * deliberately declining products so the decline analysis is meaningful

No third-party dependencies. Run from the repository root:

    python scripts/generate_seed.py
"""
from __future__ import annotations

import math
import random
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

SEED = 20261210
CUSTOMER_COUNT = 650
ORDER_COUNT = 5_000
DATA_END = datetime(2026, 12, 9, 22, 30, tzinfo=timezone.utc)
DATA_START = datetime(2024, 12, 1, 6, 0, tzinfo=timezone.utc)
DEFAULT_END = date(2026, 12, 9)

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "sql" / "03_seed.sql"

rng = random.Random(SEED)

CATALOG: dict[str, dict] = {
    "Electronics": {
        "slug": "electronics",
        "prefix": "ELC",
        "price": (24, 549),
        "description": "Audio, wearables, smart-home and desk technology",
        "products": [
            "Aura ANC Wireless Headphones",
            "Pulse Smartwatch Series 5",
            "Nimbus Bluetooth Speaker",
            "Vertex 4K Action Camera",
            "Echo Buds Pro",
            "Lumen Portable Projector",
            "Orbit Wireless Charger",
            "Drift Noise-Cancelling Earbuds",
            "Atlas Mechanical Keyboard",
            "Glide Ergonomic Mouse",
            "Nova 27-inch 4K Monitor",
            "Flux USB-C Hub",
            "Beam Smart Home Hub",
            "Halo Ring Light",
            "Signal Mesh Wi-Fi Router",
            "Volt 20K Power Bank",
        ],
    },
    "Home & Kitchen": {
        "slug": "home-kitchen",
        "prefix": "HOM",
        "price": (12, 299),
        "description": "Cookware, tableware and considered home essentials",
        "products": [
            "Terra Ceramic Dinner Set",
            "Copperline Pour-Over Kettle",
            "Ember Cast Iron Skillet",
            "Grove Bamboo Cutting Board",
            "Hearth French Press",
            "Linen Cloud Bedding Set",
            "Willow Storage Basket",
            "Stoneware Baking Dish",
            "Aroma Diffuser Mist",
            "Nordic Table Lamp",
            "Haven Cotton Throw Blanket",
            "Citrus Cold Press Juicer",
            "Sage Air Fryer Pro",
            "Cedar Knife Block Set",
            "Oasis Insulated Bottle",
            "Maple Wall Clock",
        ],
    },
    "Sports & Outdoors": {
        "slug": "sports-outdoors",
        "prefix": "SPT",
        "price": (15, 399),
        "description": "Training, trail and everyday movement gear",
        "products": [
            "Summit Trail Backpack",
            "Apex Running Shoes",
            "Titan Adjustable Dumbbell",
            "Flow Yoga Mat Pro",
            "Ridge Mountain Bike Helmet",
            "Falcon Tennis Racket",
            "Wave Swim Goggles",
            "Torque Resistance Band Set",
            "Alpine Trekking Poles",
            "Striker Match Football",
            "Hustle Speed Jump Rope",
            "Element Golf Glove",
            "Canyon Camp Sleeping Bag",
            "Velocity Cycling Jersey",
            "Anchor Waterproof Dry Bag",
            "Motion Foam Roller",
        ],
    },
    "Beauty & Personal Care": {
        "slug": "beauty-personal-care",
        "prefix": "BEA",
        "price": (8, 149),
        "description": "Skincare, fragrance and grooming rituals",
        "products": [
            "Botanic Vitamin C Serum",
            "Dewdrop Hydrating Moisturizer",
            "Silk Repair Hair Mask",
            "Golden Hour Body Oil",
            "Rose Clay Cleanser",
            "Velvet Matte Lipstick",
            "Cloud Cream Night Balm",
            "Sunveil SPF 50 Sunscreen",
            "Petal Glow Face Mist",
            "Amber Woods Eau de Parfum",
            "Lumina Sheet Mask Set",
            "Bright Eye Peptide Cream",
            "Honey Oat Body Scrub",
            "Graphite Beard Grooming Kit",
            "Pure Aloe Soothing Gel",
            "Mint Charcoal Toothpaste",
        ],
    },
    "Fashion": {
        "slug": "fashion",
        "prefix": "FAS",
        "price": (16, 259),
        "description": "Wardrobe staples built for daily wear",
        "products": [
            "Harbor Linen Shirt",
            "Metro Slim Chinos",
            "Alpine Puffer Jacket",
            "Everyday Canvas Sneakers",
            "Loom Merino Sweater",
            "Drift Denim Jacket",
            "Solstice Sunglasses",
            "Trail Waterproof Boots",
            "Atlas Leather Belt",
            "Breeze Cotton Dress",
            "Northwind Wool Scarf",
            "Voyager Weekender Bag",
            "Cove Classic T-Shirt",
            "Stride Running Socks",
            "Ember Knit Beanie",
            "Prism Silk Tie",
        ],
    },
    "Books & Stationery": {
        "slug": "books-stationery",
        "prefix": "BKS",
        "price": (6, 79),
        "description": "Reading, writing and desk-side inspiration",
        "products": [
            "The Quiet Algorithm (Hardcover)",
            "Ledger Dot-Grid Notebook",
            "Fountain Pen Heritage Edition",
            "The Art of Clear Thinking",
            "Minimal Weekly Planner",
            "Ink & Oak Desk Organizer",
            "Modern Poetry Anthology",
            "Watercolor Travel Set",
            "The Long Horizon Novel",
            "Brass Page Markers",
            "Creative Habit Workbook",
            "Blackwing Pencil Set",
            "Atlas of Small Places",
            "Leatherette Journal A5",
            "Calligraphy Starter Kit",
            "The Night Orchard",
        ],
    },
    "Toys & Games": {
        "slug": "toys-games",
        "prefix": "TOY",
        "price": (9, 199),
        "description": "Play, puzzles and curiosity for every age",
        "products": [
            "Orbit Wooden Puzzle",
            "Galaxy Explorer Kit",
            "Cedar Blocks Set",
            "Rocket Racer RC Car",
            "Wildlife Memory Game",
            "Mini Chef Play Kitchen",
            "Starlight Projector Globe",
            "Tectonic Building Tiles",
            "Forest Friends Plush Set",
            "Magnetic Travel Chess",
            "Dino Discovery Dig Kit",
            "Kite Soaring Eagle",
            "Puzzle 1000: Coastal Town",
            "Beat Drum Machine",
            "Aqua Marble Run",
            "Science Lab Volcano Kit",
        ],
    },
    "Grocery & Gourmet": {
        "slug": "grocery-gourmet",
        "prefix": "GRO",
        "price": (5, 89),
        "description": "Small-batch pantry and specialty ingredients",
        "products": [
            "Single-Origin Coffee Beans 1kg",
            "Wildflower Raw Honey",
            "Extra Virgin Olive Oil 750ml",
            "Dark Chocolate Tasting Box",
            "Loose Leaf Earl Grey Tea",
            "Sea Salt Flake Tin",
            "Artisan Sourdough Mix",
            "Maple Syrup Grade A",
            "Chili Crisp Trio",
            "Matcha Ceremonial Grade",
            "Almond Butter Crunchy",
            "Truffle Sea Salt Popcorn",
            "Pasta di Gragnano Set",
            "Botanical Tonic Syrup",
            "Smoked Paprika Duo",
            "Oat Milk Barista Blend",
        ],
    },
}

FIRST_NAMES = [
    "Olivia", "Liam", "Emma", "Noah", "Ava", "Ethan", "Sophia", "Mason",
    "Isabella", "Lucas", "Mia", "Logan", "Amelia", "James", "Harper", "Elijah",
    "Evelyn", "Caleb", "Chloe", "Nathan", "Grace", "Owen", "Nora", "Leo",
    "Maya", "Adrian", "Priya", "Arjun", "Mei", "Diego", "Sofia", "Mateo",
    "Hannah", "Jonas", "Lena", "Amara", "Kai", "Zoe", "Ravi", "Elena",
]

LAST_NAMES = [
    "Smith", "Johnson", "Brown", "Garcia", "Miller", "Davis", "Wilson",
    "Anderson", "Taylor", "Thomas", "Moore", "Jackson", "Martin", "Lee",
    "Thompson", "White", "Clark", "Ramirez", "Lewis", "Walker", "Hall",
    "Young", "Allen", "King", "Wright", "Scott", "Patel", "Nguyen", "Kim",
    "Müller", "Rossi", "Silva", "Chen", "Singh", "Nakamura", "Okafor",
    "Laurent", "Novak", "Jensen", "Costa",
]

CITIES = [
    ("New York", "United States"), ("Los Angeles", "United States"),
    ("Chicago", "United States"), ("Houston", "United States"),
    ("Seattle", "United States"), ("Austin", "United States"),
    ("Denver", "United States"), ("Boston", "United States"),
    ("Miami", "United States"), ("San Francisco", "United States"),
    ("Portland", "United States"), ("Atlanta", "United States"),
    ("Toronto", "Canada"), ("Vancouver", "Canada"), ("Montreal", "Canada"),
    ("London", "United Kingdom"), ("Manchester", "United Kingdom"),
    ("Berlin", "Germany"), ("Munich", "Germany"),
    ("Sydney", "Australia"), ("Melbourne", "Australia"),
    ("Amsterdam", "Netherlands"),
]

CANCEL_REASONS = [
    ("Customer changed mind", 30),
    ("Payment failed", 20),
    ("Delivery taking too long", 16),
    ("Found a better price", 12),
    ("Duplicate order", 9),
    ("Item temporarily out of stock", 8),
    ("Fraud suspicion", 5),
]

REFUND_REASONS = [
    ("Damaged on arrival", 38),
    ("Not as described", 27),
    ("Wrong item shipped", 19),
    ("Arrived too late", 16),
]

DECLINING_PRODUCT_IDS = {2, 7, 18, 23, 31, 39, 50, 57, 68, 75, 89, 101}
DECLINE_FROM = datetime(2026, 9, 1, tzinfo=timezone.utc)


def money(value) -> Decimal:
    return Decimal(value).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def q(value: str) -> str:
    return "'" + str(value).replace("'", "''") + "'"


def ts(value: datetime) -> str:
    return "'" + value.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M:%S+00") + "'"


def price_for(low: float, high: float) -> Decimal:
    raw = math.exp(rng.uniform(math.log(low), math.log(high)))
    whole = max(math.floor(raw), int(low))
    price = Decimal(whole) + Decimal("0.99")
    if price > Decimal(str(high)):
        price = Decimal(str(high)).quantize(Decimal("0.01"))
    return price


def weighted_reason(options):
    population = [item[0] for item in options]
    weights = [item[1] for item in options]
    return rng.choices(population, weights=weights, k=1)[0]


def random_dt(start: datetime, end: datetime) -> datetime:
    span = int((end - start).total_seconds())
    return start + timedelta(seconds=rng.randint(0, max(span, 1)))


def pick_order_dt() -> datetime:
    """Sample a date with growth, seasonality and a weekday profile."""
    start_day = DATA_START.date()
    end_day = DATA_END.date()
    dates: list[date] = []
    weights: list[float] = []
    total_days = (end_day - start_day).days
    for offset in range(total_days + 1):
        d = start_day + timedelta(days=offset)
        progress = offset / total_days
        season = {
            1: 0.82, 2: 0.86, 3: 0.94, 4: 0.97, 5: 1.00, 6: 0.97,
            7: 1.02, 8: 0.95, 9: 0.98, 10: 1.05, 11: 1.42, 12: 1.62,
        }[d.month]
        weekday = 1.06 if d.weekday() in (0, 1) else (0.88 if d.weekday() == 6 else 1.0)
        dates.append(d)
        weights.append((0.95 + 0.95 * progress) * season * weekday)
    chosen_day = rng.choices(dates, weights=weights, k=1)[0]
    hour = int(rng.triangular(7, 23, 15))
    minute = rng.randint(0, 59)
    second = rng.randint(0, 59)
    return datetime(chosen_day.year, chosen_day.month, chosen_day.day, hour, minute, second, tzinfo=timezone.utc)


def insert_block(lines: list[str], table: str, columns: list[str], rows: list[tuple], batch: int = 400) -> None:
    if not rows:
        return
    col_sql = ", ".join(columns)
    for start in range(0, len(rows), batch):
        chunk = rows[start:start + batch]
        lines.append(f"INSERT INTO {table} ({col_sql}) VALUES")
        lines.append(",\n".join("    (" + ", ".join(row) + ")" for row in chunk) + ";")
        lines.append("")


def main() -> None:
    lines: list[str] = [
        "-- ============================================================================",
        "-- StockPulse seed data (generated, deterministic)",
        "-- Generated by scripts/generate_seed.py -- seed=20261210",
        f"-- Window: {DATA_START.date()} .. {DATA_END.date()} | orders={ORDER_COUNT:,} | customers={CUSTOMER_COUNT}",
        "-- Money is numeric(12,2); timestamps are UTC.",
        "-- ============================================================================",
        "",
        "BEGIN;",
        "TRUNCATE order_items, orders, inventory, products, customers, categories RESTART IDENTITY CASCADE;",
        "",
    ]

    # ---------------------------------------------------------------- categories
    cat_rows = []
    categories: list[tuple[int, str, dict]] = []
    for idx, (cat_name, meta) in enumerate(CATALOG.items(), start=1):
        categories.append((idx, cat_name, meta))
        cat_rows.append((str(idx), q(cat_name), q(meta["slug"]), q(meta["description"])))
    insert_block(lines, "categories", ["id", "name", "slug", "description"], cat_rows)

    # ------------------------------------------------------------------ products
    products: list[dict] = []
    product_rows = []
    for cat_id, cat_name, meta in categories:
        for p_idx, name in enumerate(meta["products"], start=1):
            unit_price = price_for(*meta["price"])
            cost = money(unit_price * Decimal(str(rng.uniform(0.50, 0.70))))
            if cost >= unit_price:
                cost = money(unit_price * Decimal("0.80"))
            sku = f"{meta['prefix']}-{p_idx:03d}"
            product_id = len(products) + 1
            products.append({
                "id": product_id,
                "name": name,
                "sku": sku,
                "category_id": cat_id,
                "category_name": cat_name,
                "unit_price": unit_price,
                "cost_price": cost,
            })
            product_rows.append((
                str(product_id), q(sku), q(name), str(cat_id),
                str(unit_price), str(cost), "TRUE",
            ))
    insert_block(lines, "products", ["id", "sku", "name", "category_id", "unit_price", "cost_price", "is_active"], product_rows)

    # ----------------------------------------------------------------- customers
    customers: list[dict] = []
    customer_rows = []
    seen_emails: set[str] = set()
    for i in range(CUSTOMER_COUNT):
        first = rng.choice(FIRST_NAMES)
        last = rng.choice(LAST_NAMES)
        while True:
            email = f"{first.lower()}.{last.lower()}{rng.randint(2, 999)}@example.com"
            if email not in seen_emails:
                seen_emails.add(email)
                break
        city, country = rng.choice(CITIES)
        if i < int(CUSTOMER_COUNT * 0.55):
            created = random_dt(
                datetime(2023, 1, 1, tzinfo=timezone.utc),
                datetime(2024, 11, 30, 23, 59, tzinfo=timezone.utc),
            )
        else:
            created = random_dt(
                datetime(2024, 12, 1, tzinfo=timezone.utc),
                datetime(2026, 11, 15, 23, 59, tzinfo=timezone.utc),
            )
        opt_in = rng.random() < 0.36
        customers.append({
            "id": i + 1,
            "first_name": first,
            "last_name": last,
            "email": email,
            "city": city,
            "country": country,
            "created_at": created,
            "marketing_opt_in": opt_in,
        })
        customer_rows.append((
            str(i + 1), q(email), q(first), q(last), q(city), q(country),
            ts(created), "TRUE" if opt_in else "FALSE",
        ))
    insert_block(lines, "customers", ["id", "email", "first_name", "last_name", "city", "country", "created_at", "marketing_opt_in"], customer_rows)

    # Purchase plan: a credible DTC catalog has registered non-buyers, many
    # one-time buyers and a loyal core. Order counts are capped by customer
    # tenure so a brand-new account cannot have two years of purchase history.
    dormant_count = round(CUSTOMER_COUNT * 0.12)
    one_time_count = round(CUSTOMER_COUNT * 0.32)
    repeat_count = CUSTOMER_COUNT - dormant_count - one_time_count
    segments = (["dormant"] * dormant_count + ["one_time"] * one_time_count + ["repeat"] * repeat_count)
    rng.shuffle(segments)

    repeat_tiers = [
        ((2, 4), 20), ((5, 9), 28), ((10, 20), 28), ((21, 35), 17), ((36, 50), 7),
    ]
    order_counts: dict[int, int] = {}
    caps: dict[int, int] = {}
    for customer, segment in zip(customers, segments, strict=False):
        tenure_days = max((DATA_END - customer["created_at"]).days, 1)
        cap = max(2, min(55, int(tenure_days / 14)))
        caps[customer["id"]] = cap
        if segment == "dormant":
            order_counts[customer["id"]] = 0
        elif segment == "one_time":
            order_counts[customer["id"]] = 1
        else:
            tier = rng.choices(repeat_tiers, weights=[w for _, w in repeat_tiers], k=1)[0][0]
            order_counts[customer["id"]] = max(2, min(rng.randint(*tier), cap))

    total_planned = sum(order_counts.values())
    repeaters = [c for c in customers if order_counts[c["id"]] >= 2]
    while total_planned < ORDER_COUNT:
        # Grow loyal customers, favouring those with room and a longer tenure.
        eligible = [c for c in repeaters if order_counts[c["id"]] < caps[c["id"]]]
        if not eligible:
            break
        chosen = rng.choices(eligible, weights=[order_counts[c["id"]] for c in eligible], k=1)[0]
        order_counts[chosen["id"]] += 1
        total_planned += 1
    while total_planned > ORDER_COUNT:
        eligible = [c for c in repeaters if order_counts[c["id"]] > 2]
        if not eligible:
            break
        chosen = rng.choices(eligible, weights=[order_counts[c["id"]] - 2 for c in eligible], k=1)[0]
        order_counts[chosen["id"]] -= 1
        total_planned -= 1

    order_plan: list[tuple[datetime, dict]] = []
    for customer in customers:
        count = order_counts[customer["id"]]
        earliest = customer["created_at"] + timedelta(hours=8)
        for _ in range(count):
            candidate = None
            for _ in range(30):
                sampled = pick_order_dt()
                if sampled >= earliest:
                    candidate = sampled
                    break
            if candidate is None:
                candidate = random_dt(earliest, DATA_END)
            order_plan.append((candidate, customer))
    order_plan.sort(key=lambda pair: pair[0])

    # Product popularity: a handful of hero SKUs, many long-tail items. Declining
    # SKUs are boosted historically and then almost switched off from Sep 2026.
    product_weights = []
    for product in products:
        weight = (1.0 / ((product["id"] % 16) + 3) ** 0.55) * rng.uniform(0.45, 1.9)
        if product["id"] in DECLINING_PRODUCT_IDS:
            weight *= 2.4
        product_weights.append(weight)

    # -------------------------------------------------------------------- orders
    orders: list[dict] = []
    order_rows = []
    item_rows = []
    yearly_seq: Counter[int] = Counter()
    item_id = 0

    payment_choices = ["card", "paypal", "wallet", "bank_transfer", "gift_card"]
    payment_weights = [0.55, 0.22, 0.12, 0.06, 0.05]
    channel_choices = ["web", "mobile_app", "marketplace"]
    channel_weights = [0.58, 0.34, 0.08]

    for order_id, (placed_at, customer) in enumerate(order_plan, start=1):
        n_items = rng.choices([1, 2, 3, 4, 5], weights=[0.26, 0.32, 0.23, 0.13, 0.06], k=1)[0]
        chosen: list[dict] = []
        local_weights = list(product_weights)
        for _ in range(n_items):
            if placed_at >= DECLINE_FROM:
                for j, product in enumerate(products):
                    if product["id"] in DECLINING_PRODUCT_IDS:
                        local_weights[j] = product_weights[j] * 0.08
            for _attempt in range(30):
                product = rng.choices(products, weights=local_weights, k=1)[0]
                if product not in chosen:
                    chosen.append(product)
                    break
            else:
                remaining = [p for p in products if p not in chosen]
                if remaining:
                    chosen.append(rng.choice(remaining))

        subtotal = Decimal("0")
        order_items = []
        for product in chosen:
            quantity = rng.choices([1, 2, 3, 4, 5], weights=[0.64, 0.22, 0.09, 0.04, 0.01], k=1)[0]
            gross = money(product["unit_price"] * quantity)
            in_holiday = placed_at.month in (11, 12)
            discount_pct = 0
            if rng.random() < (0.38 if in_holiday else 0.26):
                discount_pct = rng.choices([5, 10, 15, 20], weights=[40, 32, 19, 9], k=1)[0]
            discount = money(gross * Decimal(discount_pct) / Decimal("100"))
            line_total = money(gross - discount)
            subtotal += line_total
            order_items.append((product, quantity, discount, line_total))

        subtotal = money(subtotal)
        shipping = Decimal("0.00") if subtotal >= Decimal("75") else rng.choice(
            [Decimal("5.99"), Decimal("6.99"), Decimal("7.99")]
        )
        if customer["country"] != "United States" and shipping > 0:
            shipping = money(shipping + Decimal("4.00"))
        order_discount = Decimal("0.00")
        if rng.random() < 0.09 and subtotal >= Decimal("30"):
            order_discount = rng.choice([Decimal("5.00"), Decimal("10.00")])
        total = money(subtotal + shipping - order_discount)

        age_days = (DATA_END.date() - placed_at.date()).days
        if age_days <= 2:
            status = rng.choices(
                ["completed", "shipped", "pending", "cancelled"],
                weights=[0.46, 0.27, 0.23, 0.04], k=1,
            )[0]
        elif age_days <= 10:
            status = rng.choices(
                ["completed", "shipped", "pending", "cancelled", "refunded"],
                weights=[0.68, 0.18, 0.03, 0.08, 0.03], k=1,
            )[0]
        else:
            status = rng.choices(
                ["completed", "shipped", "cancelled", "refunded", "pending"],
                weights=[0.929, 0.008, 0.046, 0.014, 0.003], k=1,
            )[0]

        cancelled_at = None
        reason = None
        if status in ("cancelled", "refunded"):
            cancel_delay = timedelta(minutes=rng.randint(30, 60 * 24 * 6))
            cancelled_at = min(placed_at + cancel_delay, DATA_END)
            reason = weighted_reason(CANCEL_REASONS if status == "cancelled" else REFUND_REASONS)

        yearly_seq[placed_at.year] += 1
        order_number = f"SP-{placed_at.year}-{yearly_seq[placed_at.year]:05d}"
        orders.append({
            "id": order_id,
            "customer_id": customer["id"],
            "placed_at": placed_at,
            "status": status,
            "subtotal": subtotal,
            "total": total,
            "country": customer["country"],
        })
        order_rows.append((
            str(order_id), q(order_number), str(customer["id"]), q(status),
            ts(placed_at),
            "NULL" if cancelled_at is None else ts(cancelled_at),
            "NULL" if reason is None else q(reason),
            q(rng.choices(payment_choices, weights=payment_weights, k=1)[0]),
            q(rng.choices(channel_choices, weights=channel_weights, k=1)[0]),
            str(subtotal), str(shipping), str(order_discount), str(total),
        ))

        for product, quantity, discount, _line_total in order_items:
            item_id += 1
            item_rows.append((
                str(item_id), str(order_id), str(product["id"]), str(quantity),
                str(product["unit_price"]), str(discount),
            ))

    insert_block(lines, "orders", [
        "id", "order_number", "customer_id", "status", "placed_at", "cancelled_at",
        "cancellation_reason", "payment_method", "sales_channel", "subtotal",
        "shipping_fee", "discount_amount", "total_amount",
    ], order_rows)

    insert_block(lines, "order_items", [
        "id", "order_id", "product_id", "quantity", "unit_price", "discount_amount",
    ], item_rows, batch=500)

    # ----------------------------------------------------------------- inventory
    units_30d: Counter[int] = Counter()
    cutoff = DATA_END - timedelta(days=30)
    order_by_id = {order["id"]: order for order in orders}
    for (_, order_id, product_id, qty, _, _) in item_rows:
        order = order_by_id[int(order_id)]
        if order["status"] == "completed" and order["placed_at"] >= cutoff:
            units_30d[int(product_id)] += int(qty)

    warehouse_by_cat = {
        1: "WH-WEST", 2: "WH-EAST", 3: "WH-WEST", 4: "WH-CENTRAL",
        5: "WH-EAST", 6: "WH-CENTRAL", 7: "WH-WEST", 8: "WH-EAST",
    }
    inventory_rows = []
    low_count = out_count = 0
    for product in products:
        sold = units_30d.get(product["id"], 0)
        reorder = max(8, round(sold * 0.55))
        roll = rng.random()
        if roll < 0.045:
            stock = 0
            out_count += 1
        elif roll < 0.19:
            stock = rng.randint(1, max(1, reorder))
            low_count += 1
        elif roll < 0.32:
            stock = rng.randint(reorder + 1, max(reorder + 2, int(reorder * 1.45)))
        else:
            stock = rng.randint(max(reorder + 2, int(reorder * 1.6)), max(reorder + 5, reorder * 5 + 20))
        restocked = DATA_END - timedelta(days=rng.randint(2, 75), hours=rng.randint(0, 20))
        inventory_rows.append((
            str(product["id"]), str(stock), str(reorder),
            q(warehouse_by_cat[product["category_id"]]), ts(restocked), ts(DATA_END),
        ))
    insert_block(lines, "inventory", [
        "product_id", "stock_on_hand", "reorder_level", "warehouse_code",
        "last_restocked_at", "updated_at",
    ], inventory_rows)

    lines.extend([
        "-- Keep identity sequences in sync with explicit seed ids.",
        "SELECT setval(pg_get_serial_sequence('categories', 'id'), (SELECT MAX(id) FROM categories));",
        "SELECT setval(pg_get_serial_sequence('products', 'id'), (SELECT MAX(id) FROM products));",
        "SELECT setval(pg_get_serial_sequence('customers', 'id'), (SELECT MAX(id) FROM customers));",
        "SELECT setval(pg_get_serial_sequence('orders', 'id'), (SELECT MAX(id) FROM orders));",
        "SELECT setval(pg_get_serial_sequence('order_items', 'id'), (SELECT MAX(id) FROM order_items));",
        "",
        "COMMIT;",
        "",
        "ANALYZE categories;",
        "ANALYZE products;",
        "ANALYZE customers;",
        "ANALYZE orders;",
        "ANALYZE order_items;",
        "ANALYZE inventory;",
        "",
    ])

    OUT.write_text("\n".join(lines), encoding="utf-8")

    # ---------------------------------------------------------------- diagnostics
    completed = [o for o in orders if o["status"] == "completed"]
    revenue = sum((total for o in completed for total in [o["subtotal"]]), Decimal("0"))
    aov = revenue / max(len(completed), 1)
    statuses = Counter(o["status"] for o in orders)
    print(f"Wrote {OUT} ({OUT.stat().st_size / 1_048_576:.2f} MB)")
    print(f"customers={len(customers)} products={len(products)} orders={len(orders)} order_items={len(item_rows)}")
    print(f"statuses={dict(statuses)}")
    print(f"purchase_segments={{'dormant': {dormant_count}, 'one_time': {one_time_count}, 'repeat': {repeat_count}}}")
    print(f"completed_revenue=${revenue:,.2f} completed_aov=${aov:,.2f}")
    print(f"inventory low={low_count} out={out_count} low_threshold_rows={low_count + out_count}")


if __name__ == "__main__":
    main()
