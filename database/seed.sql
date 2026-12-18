-- MOWS Kids Clothing - Initial Seed Data
-- Note: Product prices, fabric GSM/specs, and contact details marked as sample data
-- should be confirmed by the brand owner before live launch (BRD Section 17).

USE `mows_clothing`;

-- Default Admin User (Email: admin@mowskids.com | Password: MowsAdmin@2026 - CHANGE AFTER DEPLOY)
INSERT INTO `users` (`name`, `email`, `phone`, `password_hash`, `role`) VALUES
('MOWS Store Admin', 'admin@mowskids.com', '+91 98765 43210', '$2y$10$Z1W0roZf2vzbRHShw.0jmeTaE63/yKlE2hIH10aDAtpi4zkfUcjFW', 'admin')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- 5 Style Collections from BRD & Homepage Mockup
INSERT INTO `collections` (`id`, `slug`, `name`, `tagline`, `description`, `bg_color`, `accent_color`, `image_url`, `banner_image_url`, `banner_images_json`, `sort_order`, `is_active`) VALUES
(1, 'mini-rebels', 'MINI REBELS', 'Street-inspired looks', 'Korean-inspired streetwear, oversized T-shirts, bold graphics and relaxed silhouettes for confident little personalities.', '#EAF2FA', '#09226C', '/assets/collections/mini-rebels.jpg', '/assets/banners/col-mini-rebels.jpg', '["/assets/banners/col-mini-rebels.jpg","/assets/banners/home-new-arrivals-wide.jpg"]', 1, 1),
(2, 'play-buddies', 'PLAY BUDDIES', 'Colourful everyday style', 'Playful, bright and cheerful everyday outfits crafted for comfort and non-stop movement.', '#FFF4D6', '#FEB50D', '/assets/collections/play-buddies.jpg', '/assets/banners/col-play-buddies.jpg', '["/assets/banners/col-play-buddies.jpg","/assets/banners/home-smiley-trio.jpg"]', 2, 1),
(3, 'mini-icons', 'MINI ICONS', 'Simple. Smart. Stylish', 'Clean minimalist essentials with subtle modern details for effortless daily dressing.', '#EBF2E8', '#09226C', '/assets/collections/mini-icons.jpg', '/assets/banners/col-mini-icons.jpg', '["/assets/banners/col-mini-icons.jpg","/assets/banners/cat-tshirts.jpg"]', 3, 1),
(4, 'vibe-tribe', 'VIBE TRIBE', 'Co-ordinated outfits', 'Matching co-ord sets and complementary tops and bottoms built for effortless style.', '#E6F0FA', '#FEB50D', '/assets/collections/vibe-tribe.jpg', '/assets/banners/col-vibe-tribe.jpg', '["/assets/banners/col-vibe-tribe.jpg","/assets/banners/home-trio-wide.jpg"]', 4, 1),
(5, 'little-explorers', 'LITTLE EXPLORERS', 'Adventure ready', 'Cargo pants, relaxed hoodies and sporty casual looks ready for every outdoor adventure.', '#ECEFE6', '#09226C', '/assets/collections/little-explorers.jpg', '/assets/banners/col-little-explorers.jpg', '["/assets/banners/col-little-explorers.jpg","/assets/banners/cat-bottoms.jpg"]', 5, 1)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `tagline` = VALUES(`tagline`), `image_url` = VALUES(`image_url`), `banner_image_url` = VALUES(`banner_image_url`), `banner_images_json` = VALUES(`banner_images_json`);

-- 4 Dynamic Shop Categories
INSERT INTO `categories` (`id`, `slug`, `name`, `tagline`, `image_url`, `banner_image_url`, `banner_images_json`, `bg_color`, `link_url`, `sort_order`, `is_active`) VALUES
(1, 't-shirts', 'T-Shirts', 'Oversized & Graphic Tees', '/assets/categories/tshirts.jpg', '/assets/banners/cat-tshirts.jpg', '["/assets/banners/cat-tshirts.jpg","/assets/banners/home-new-arrivals-wide.jpg","/assets/banners/col-mini-rebels.jpg"]', '#EAF1FB', '/shop?category=T-Shirts', 1, 1),
(2, 'bottoms', 'Bottoms', 'Cargos, Joggers & Shorts', '/assets/categories/bottoms.jpg', '/assets/banners/cat-bottoms.jpg', '["/assets/banners/cat-bottoms.jpg","/assets/banners/col-little-explorers.jpg","/assets/banners/home-trio-wide.jpg"]', '#FFF6DC', '/shop?category=Bottoms', 2, 1),
(3, 'co-ords-sets', 'Co-ords & Sets', 'Matching Everyday Outfits', '/assets/categories/coords.jpg', '/assets/banners/cat-coords.jpg', '["/assets/banners/cat-coords.jpg","/assets/banners/col-vibe-tribe.jpg","/assets/banners/home-smiley-trio.jpg"]', '#EAF1FB', '/shop?category=Co-ordinated+Sets', 3, 1),
(4, 'hoodies-sweatshirts', 'Hoodies & Sweatshirts', 'Cozy Streetwear Layers', '/assets/categories/hoodies.jpg', '/assets/banners/cat-hoodies.jpg', '["/assets/banners/cat-hoodies.jpg","/assets/banners/col-little-explorers.jpg","/assets/banners/home-new-arrivals-wide.jpg"]', '#FFF6DC', '/shop?category=Hoodies', 4, 1)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `image_url` = VALUES(`image_url`), `banner_image_url` = VALUES(`banner_image_url`), `banner_images_json` = VALUES(`banner_images_json`), `link_url` = VALUES(`link_url`);

-- 22 Initial Sample Products (20-40 launch catalogue target)
INSERT INTO `products` (
  `id`, `sku`, `slug`, `name`, `collection_id`, `category`, `short_description`, `description`,
  `price`, `compare_at_price`, `fabric_composition`, `gsm`, `fit_type`, `neck_style`, `sleeve_type`,
  `print_technique`, `care_instructions`, `weight_grams`, `age_range`, `is_new_arrival`, `is_featured`, `is_best_seller`, `status`
) VALUES
(1, 'MR-001', 'mows-mini-rebels-tee', 'MOWS Mini Rebels Tee', 1, 'Oversized T-Shirts',
 'Relaxed street-inspired navy tee with bold MOWS crown emblem.',
 'A relaxed, Korean streetwear-inspired T-shirt featuring the signature MOWS crown emblem. Designed for everyday comfort and confident little personalities. (Sample product — confirm final fabric specs before launch.)',
 799.00, 999.00, 'Cotton Jersey (to be confirmed with supplier)', 'To be confirmed', 'Oversized / Relaxed', 'Ribbed Crew Neck', 'Half Sleeve (Drop Shoulder)',
 'Screen / Puff Print (to be confirmed)', 'Machine wash cold with similar colours. Do not iron directly on print.', 220, '4–15 years', 1, 1, 1, 'active'),

(2, 'PB-001', 'mows-dream-big-tee', 'MOWS Dream Big Tee', 2, 'Graphic T-Shirts',
 'Warm cream graphic tee with uplifting Dream Big artwork.',
 'Brighten everyday outfits with the Dream Big graphic T-shirt in warm cream. Soft, breathable feel tailored for active play. (Sample product — confirm final specs before launch.)',
 799.00, 949.00, 'Cotton Jersey (to be confirmed with supplier)', 'To be confirmed', 'Relaxed Fit', 'Ribbed Crew Neck', 'Half Sleeve',
 'Water-based Print (to be confirmed)', 'Gentle machine wash cold. Dry in shade.', 210, '4–15 years', 1, 1, 1, 'active'),

(3, 'LE-001', 'mows-cargo-pants', 'MOWS Cargo Pants', 5, 'Cargo Pants',
 'Olive relaxed-fit cargo trousers with roomy utility pockets.',
 'Adventure-ready cargo pants inspired by Seoul street fashion. Features articulated pockets, an easy elasticated waistband, and relaxed tapered legs for unrestricted play.',
 1199.00, 1499.00, 'Cotton Twill (to be confirmed with supplier)', 'To be confirmed', 'Relaxed Utility Fit', 'Elasticated Waistband', 'Full Length',
 'Solid Garment Dye', 'Machine wash cold separately. Tumble dry low.', 380, '4–15 years', 1, 1, 1, 'active'),

(4, 'LE-002', 'mows-cool-hoodie', 'MOWS Cool Hoodie', 5, 'Hoodies',
 'Royal navy pullover hoodie with signature golden MOWS crown badge.',
 'Cozy streetwear layer crafted in Royal Navy with golden-yellow crown detailing. Ideal for breezy evenings and weekend outings.',
 1599.00, 1999.00, 'Cotton Fleece (to be confirmed with supplier)', 'To be confirmed', 'Relaxed Boxy Fit', 'Double-lined Hood', 'Full Sleeve',
 'Embroidery + Print (to be confirmed)', 'Machine wash cold inside out. Do not bleach.', 460, '4–15 years', 1, 1, 1, 'active'),

(5, 'MR-002', 'seoul-skate-oversized-tee', 'Seoul Skate Oversized Tee', 1, 'Oversized T-Shirts',
 'Drop-shoulder charcoal tee inspired by Seoul youth street style.',
 'Clean front profile with bold back streetwear typography. Designed for boys aged 4–15 who love modern relaxed silhouettes.',
 849.00, NULL, 'Cotton Single Jersey (to be confirmed)', 'To be confirmed', 'Oversized', 'Crew Neck', 'Drop Shoulder Half Sleeve',
 'High-density Print', 'Wash inside out in cold water.', 230, '4–15 years', 1, 1, 0, 'active'),

(6, 'MR-003', 'crown-crest-boxy-tee', 'Crown Crest Boxy Tee', 1, 'Graphic T-Shirts',
 'Golden yellow statement tee with minimalist navy crest.',
 'Standout golden-yellow shade paired with clean navy typography for playful everyday confidence.',
 749.00, 899.00, 'Cotton Jersey (to be confirmed)', 'To be confirmed', 'Boxy Fit', 'Crew Neck', 'Half Sleeve',
 'Soft-hand Screen Print', 'Gentle wash cold.', 215, '4–15 years', 0, 1, 0, 'active'),

(7, 'MR-004', 'urban-explorer-tee', 'Urban Explorer Tee', 1, 'Oversized T-Shirts',
 'A relaxed, street-inspired T-shirt designed for everyday comfort.',
 'Signature Mini Rebels silhouette pairing Korean streetwear proportions with everyday Indian weather breathability.',
 799.00, NULL, 'Cotton (to be confirmed)', 'To be confirmed', 'Oversized / Relaxed', 'Ribbed Crew Neck', 'Half Sleeve',
 'Screen Print', 'Machine wash cold.', 220, '4–15 years', 0, 0, 0, 'active'),

(8, 'MR-005', 'street-spark-joggers', 'Street Spark Joggers', 1, 'Joggers',
 'Tapered navy joggers with golden side-piping detail.',
 'Easy-move cuffed joggers built to pair effortlessly with any MOWS oversized tee.',
 1099.00, 1299.00, 'Cotton Loopback (to be confirmed)', 'To be confirmed', 'Relaxed Tapered', 'Drawcord Waist', 'Full Length',
 'Piping & Woven Label', 'Machine wash cold.', 340, '4–15 years', 0, 1, 0, 'active'),

(9, 'MR-006', 'graffiti-wave-tee', 'Graffiti Wave Tee', 1, 'Printed T-Shirts',
 'Playful hand-drawn wave graphic on crisp white.',
 'Artistic hand-sketched street wave motif on breathable white jersey.',
 799.00, NULL, 'Cotton Jersey (to be confirmed)', 'To be confirmed', 'Relaxed', 'Crew Neck', 'Half Sleeve',
 'Digital Print', 'Cold wash inside out.', 210, '4–15 years', 0, 0, 0, 'active'),

(10, 'PB-002', 'sunshine-smiley-tee', 'Sunshine Smiley Tee', 2, 'Graphic T-Shirts',
 'Bright golden yellow everyday tee with playful smile icon.',
 'Cheerful golden-yellow tee created to bring instant energy to playdates and school-free weekends.',
 699.00, 849.00, 'Cotton Jersey (to be confirmed)', 'To be confirmed', 'Regular Relaxed', 'Crew Neck', 'Half Sleeve',
 'Water-based Print', 'Machine wash cold.', 200, '4–15 years', 1, 1, 0, 'active'),

(11, 'PB-003', 'colorblock-play-tee', 'Colorblock Play Tee', 2, 'Casual T-Shirts',
 'Navy, cream and golden yellow colorblock jersey tee.',
 'Three-tone colorblock tee celebrating the signature MOWS palette.',
 849.00, NULL, 'Cotton Jersey (to be confirmed)', 'To be confirmed', 'Relaxed', 'Contrast Crew Neck', 'Half Sleeve',
 'Cut & Sew Colorblock', 'Wash with like colours.', 225, '4–15 years', 0, 0, 0, 'active'),

(12, 'PB-004', 'happy-trails-shorts', 'Happy Trails Cotton Shorts', 2, 'Shorts',
 'Breathable above-knee shorts with deep play pockets.',
 'Lightweight everyday shorts designed for warm Indian afternoons and active playground time.',
 749.00, 899.00, 'Cotton Terry / Twill (to be confirmed)', 'To be confirmed', 'Relaxed', 'Elastic Waist + Drawstring', 'Above Knee',
 'Solid Dyed', 'Machine wash cold.', 210, '4–15 years', 0, 1, 0, 'active'),

(13, 'PB-005', 'doodle-crew-tee', 'Doodle Crew Tee', 2, 'Printed T-Shirts',
 'Hand-drawn stars and crowns all-over playful print.',
 'Inspired by childhood sketchbooks, covered in subtle MOWS crown and star doodles.',
 799.00, NULL, 'Cotton Jersey (to be confirmed)', 'To be confirmed', 'Relaxed', 'Crew Neck', 'Half Sleeve',
 'All-over Reactive Print', 'Machine wash cold.', 215, '4–15 years', 0, 0, 0, 'active'),

(14, 'PB-006', 'confetti-pop-joggers', 'Confetti Pop Shorts', 2, 'Shorts',
 'Warm cream knit shorts with navy contrast pocket trim.',
 'Soft knit shorts engineered for all-day indoor and outdoor comfort.',
 799.00, NULL, 'Cotton Loopback (to be confirmed)', 'To be confirmed', 'Relaxed', 'Elastic Waist', 'Above Knee',
 'Contrast Trim', 'Gentle wash cold.', 220, '4–15 years', 0, 0, 0, 'active'),

(15, 'MI-001', 'olive-minimal-tee', 'Olive Minimal Everyday Tee', 3, 'Casual T-Shirts',
 'Clean earthy olive tee with subtle chest MOWS tag.',
 'Understated Korean minimalist aesthetic in versatile olive green.',
 699.00, NULL, 'Combed Cotton (to be confirmed)', 'To be confirmed', 'Smart Relaxed', 'Ribbed Crew Neck', 'Half Sleeve',
 'Woven Chest Tab', 'Machine wash cold.', 210, '4–15 years', 1, 1, 0, 'active'),

(16, 'MI-002', 'cream-signature-polo', 'Cream Signature Knit Polo', 3, 'Casual T-Shirts',
 'Smart collared knit polo in warm cream with navy trim.',
 'Polished enough for family dinners yet soft enough for everyday wear.',
 999.00, 1199.00, 'Cotton Pique / Knit (to be confirmed)', 'To be confirmed', 'Smart Regular', 'Collar Placket', 'Half Sleeve',
 'Minimal Embroidery', 'Machine wash gentle.', 250, '4–15 years', 0, 1, 0, 'active'),

(17, 'MI-003', 'navy-essential-tee', 'Royal Navy Essential Tee', 3, 'Casual T-Shirts',
 'Crisp everyday Royal Navy tee with clean neckline.',
 'A wardrobe staple in deep Royal Navy crafted for easy layering.',
 649.00, NULL, 'Cotton Jersey (to be confirmed)', 'To be confirmed', 'Regular Relaxed', 'Crew Neck', 'Half Sleeve',
 'Minimal Hem Label', 'Machine wash cold.', 205, '4–15 years', 0, 0, 0, 'active'),

(18, 'MI-004', 'sand-chino-shorts', 'Sand Everyday Chino Shorts', 3, 'Shorts',
 'Smart-casual warm sand shorts with side slash pockets.',
 'Clean tailored shorts that pair smoothly with polos and oversized tees alike.',
 899.00, NULL, 'Cotton Twill (to be confirmed)', 'To be confirmed', 'Smart Relaxed', 'Half-Elastic Waist', 'Above Knee',
 'Solid Dyed', 'Machine wash cold.', 240, '4–15 years', 0, 0, 0, 'active'),

(19, 'MI-005', 'slate-pocket-tee', 'Slate Pocket Minimal Tee', 3, 'Casual T-Shirts',
 'Soft slate blue tee with tonal stitched chest pocket.',
 'Minimalist pocket tee with crisp stitching details.',
 749.00, NULL, 'Cotton Jersey (to be confirmed)', 'To be confirmed', 'Relaxed', 'Crew Neck', 'Half Sleeve',
 'Tonal Stitching', 'Machine wash cold.', 215, '4–15 years', 0, 0, 0, 'active'),

(20, 'MI-006', 'cloud-relaxed-trousers', 'Cloud Relaxed Cotton Pants', 3, 'Joggers',
 'Straight-leg cream cotton pants for smart Korean casual styling.',
 'Breezy straight-cut cotton trousers built for effortless modern outfits.',
 1149.00, NULL, 'Cotton Twill (to be confirmed)', 'To be confirmed', 'Relaxed Straight', 'Elasticated Waist', 'Full Length',
 'Solid', 'Cold gentle wash.', 330, '4–15 years', 0, 0, 0, 'active'),

(21, 'VT-001', 'vibe-tribe-navy-coord', 'Vibe Tribe Colorblock Co-ord Set', 4, 'Co-ordinated Sets',
 'Two-piece navy & white colorblock tee and matching shorts set.',
 'Effortlessly coordinated top-and-bottom outfit inspired by contemporary Korean kids lookbooks.',
 1499.00, 1799.00, 'Cotton Jersey / Loopback (to be confirmed)', 'To be confirmed', 'Relaxed Co-ord', 'Crew Neck + Elastic Waist', 'Half Sleeve',
 'Cut & Sew Paneling', 'Machine wash cold together.', 390, '4–15 years', 1, 1, 1, 'active'),

(22, 'VT-002', 'little-explorer-hoodie-set', 'Adventure Cream Hoodie & Cargo Set', 4, 'Co-ordinated Sets',
 'Warm cream pullover hoodie paired with olive adventure cargos.',
 'Complete two-piece adventure kit combining our signature warm cream hoodie and utility cargo pants.',
 2199.00, 2599.00, 'Cotton Fleece + Twill (to be confirmed)', 'To be confirmed', 'Relaxed', 'Hooded + Elastic Waist', 'Full Sleeve',
 'Minimal Chest Emblem', 'Machine wash cold inside out.', 680, '4–15 years', 0, 1, 0, 'active')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `price` = VALUES(`price`);

-- Product Images (primary front view + detail views)
INSERT INTO `product_images` (`product_id`, `image_url`, `view_type`, `alt_text`, `sort_order`) VALUES
(1, '/assets/products/mini-rebels-tee.jpg', 'front', 'MOWS Mini Rebels Tee Front View', 1),
(1, '/assets/products/navy-m-tee-model.jpg', 'model', 'MOWS Mini Rebels Tee Model View', 2),
(2, '/assets/products/dream-big-tee.jpg', 'front', 'MOWS Dream Big Tee Front View', 1),
(2, '/assets/products/cream-mows-tee-model.jpg', 'model', 'MOWS Dream Big Tee Model View', 2),
(3, '/assets/products/cargo-pants.jpg', 'front', 'MOWS Cargo Pants Front View', 1),
(3, '/assets/categories/bottoms.jpg', 'model', 'MOWS Cargo Pants Fit View', 2),
(4, '/assets/products/cool-hoodie.jpg', 'front', 'MOWS Cool Hoodie Front View', 1),
(4, '/assets/products/navy-m-hoodie-model.jpg', 'model', 'MOWS Cool Hoodie Model View', 2),
(5, '/assets/products/navy-m-model-sunglasses.jpg', 'front', 'Seoul Skate Oversized Tee', 1),
(6, '/assets/products/play-mode-yellow.jpg', 'front', 'Crown Crest Boxy Tee', 1),
(7, '/assets/products/navy-m-tee-model.jpg', 'front', 'Urban Explorer Tee', 1),
(8, '/assets/categories/bottoms.jpg', 'front', 'Street Spark Joggers', 1),
(9, '/assets/products/cream-mows-tee-model.jpg', 'front', 'Graffiti Wave Tee', 1),
(10, '/assets/collections/play-buddies.jpg', 'front', 'Sunshine Smiley Tee', 1),
(11, '/assets/products/varsity-duo.jpg', 'front', 'Colorblock Play Tee', 1),
(12, '/assets/products/cargo-pants.jpg', 'front', 'Happy Trails Cotton Shorts', 1),
(13, '/assets/products/striped-play-tee.jpg', 'front', 'Doodle Crew Tee', 1),
(14, '/assets/categories/bottoms.jpg', 'front', 'Confetti Pop Shorts', 1),
(15, '/assets/collections/mini-icons.jpg', 'front', 'Olive Minimal Everyday Tee', 1),
(16, '/assets/products/cream-mows-tee-model.jpg', 'front', 'Cream Signature Knit Polo', 1),
(17, '/assets/products/mini-rebels-tee.jpg', 'front', 'Royal Navy Essential Tee', 1),
(18, '/assets/products/cargo-pants.jpg', 'front', 'Sand Everyday Chino Shorts', 1),
(19, '/assets/collections/mini-icons.jpg', 'front', 'Slate Pocket Minimal Tee', 1),
(20, '/assets/categories/bottoms.jpg', 'front', 'Cloud Relaxed Cotton Pants', 1),
(21, '/assets/categories/coords.jpg', 'front', 'Vibe Tribe Colorblock Co-ord Set', 1),
(22, '/assets/products/cream-mows-hoodie.jpg', 'front', 'Adventure Cream Hoodie & Cargo Set', 1);

-- Product Variants across Sizes (4-5Y, 6-7Y, 8-9Y, 10-11Y, 12-13Y, 14-15Y) & Brand Colors
INSERT INTO `product_variants` (`product_id`, `sku`, `color_name`, `color_hex`, `size`, `stock_qty`) VALUES
(1, 'MR-001-NVY-45Y', 'Royal Navy', '#09226C', '4-5Y', 12),
(1, 'MR-001-NVY-67Y', 'Royal Navy', '#09226C', '6-7Y', 15),
(1, 'MR-001-NVY-89Y', 'Royal Navy', '#09226C', '8-9Y', 18),
(1, 'MR-001-NVY-1011Y', 'Royal Navy', '#09226C', '10-11Y', 14),
(1, 'MR-001-NVY-1213Y', 'Royal Navy', '#09226C', '12-13Y', 10),
(1, 'MR-001-CRM-67Y', 'Warm Cream', '#F5EEDC', '6-7Y', 10),
(1, 'MR-001-CRM-89Y', 'Warm Cream', '#F5EEDC', '8-9Y', 12),

(2, 'PB-001-CRM-45Y', 'Warm Cream', '#F5EEDC', '4-5Y', 14),
(2, 'PB-001-CRM-67Y', 'Warm Cream', '#F5EEDC', '6-7Y', 16),
(2, 'PB-001-CRM-89Y', 'Warm Cream', '#F5EEDC', '8-9Y', 14),
(2, 'PB-001-CRM-1011Y', 'Warm Cream', '#F5EEDC', '10-11Y', 11),
(2, 'PB-001-NVY-89Y', 'Royal Navy', '#09226C', '8-9Y', 9),
(2, 'PB-001-OLV-1011Y', 'Olive Green', '#5E6846', '10-11Y', 8),

(3, 'LE-001-OLV-45Y', 'Olive Green', '#5E6846', '4-5Y', 10),
(3, 'LE-001-OLV-67Y', 'Olive Green', '#5E6846', '6-7Y', 15),
(3, 'LE-001-OLV-89Y', 'Olive Green', '#5E6846', '8-9Y', 14),
(3, 'LE-001-OLV-1011Y', 'Olive Green', '#5E6846', '10-11Y', 12),
(3, 'LE-001-OLV-1213Y', 'Olive Green', '#5E6846', '12-13Y', 9),
(3, 'LE-001-BLK-89Y', 'Charcoal Black', '#1E2430', '8-9Y', 10),

(4, 'LE-002-NVY-67Y', 'Royal Navy', '#09226C', '6-7Y', 12),
(4, 'LE-002-NVY-89Y', 'Royal Navy', '#09226C', '8-9Y', 15),
(4, 'LE-002-NVY-1011Y', 'Royal Navy', '#09226C', '10-11Y', 12),
(4, 'LE-002-NVY-1213Y', 'Royal Navy', '#09226C', '12-13Y', 8),
(4, 'LE-002-CRM-89Y', 'Warm Cream', '#F5EEDC', '8-9Y', 7),

(5, 'MR-002-BLK-67Y', 'Charcoal Black', '#1E2430', '6-7Y', 14),
(5, 'MR-002-BLK-89Y', 'Charcoal Black', '#1E2430', '8-9Y', 16),
(5, 'MR-002-BLK-1011Y', 'Charcoal Black', '#1E2430', '10-11Y', 11),
(6, 'MR-003-YLW-67Y', 'Golden Yellow', '#FEB50D', '6-7Y', 12),
(6, 'MR-003-YLW-89Y', 'Golden Yellow', '#FEB50D', '8-9Y', 14),
(7, 'MR-004-NVY-89Y', 'Royal Navy', '#09226C', '8-9Y', 15),
(7, 'MR-004-NVY-1011Y', 'Royal Navy', '#09226C', '10-11Y', 12),
(8, 'MR-005-NVY-67Y', 'Royal Navy', '#09226C', '6-7Y', 10),
(8, 'MR-005-NVY-89Y', 'Royal Navy', '#09226C', '8-9Y', 12),
(9, 'MR-006-WHT-67Y', 'Warm Cream', '#FFF9EB', '6-7Y', 11),
(9, 'MR-006-WHT-89Y', 'Warm Cream', '#FFF9EB', '8-9Y', 14),

(10, 'PB-002-YLW-45Y', 'Golden Yellow', '#FEB50D', '4-5Y', 16),
(10, 'PB-002-YLW-67Y', 'Golden Yellow', '#FEB50D', '6-7Y', 18),
(10, 'PB-002-YLW-89Y', 'Golden Yellow', '#FEB50D', '8-9Y', 14),
(11, 'PB-003-NVY-67Y', 'Royal Navy', '#09226C', '6-7Y', 12),
(11, 'PB-003-NVY-89Y', 'Royal Navy', '#09226C', '8-9Y', 12),
(12, 'PB-004-SND-67Y', 'Warm Sand', '#D6C4A3', '6-7Y', 15),
(12, 'PB-004-SND-89Y', 'Warm Sand', '#D6C4A3', '8-9Y', 15),
(13, 'PB-005-CRM-45Y', 'Warm Cream', '#F5EEDC', '4-5Y', 12),
(13, 'PB-005-CRM-67Y', 'Warm Cream', '#F5EEDC', '6-7Y', 14),
(14, 'PB-006-CRM-67Y', 'Warm Cream', '#F5EEDC', '6-7Y', 12),
(14, 'PB-006-CRM-89Y', 'Warm Cream', '#F5EEDC', '8-9Y', 12),

(15, 'MI-001-OLV-67Y', 'Olive Green', '#5E6846', '6-7Y', 14),
(15, 'MI-001-OLV-89Y', 'Olive Green', '#5E6846', '8-9Y', 16),
(15, 'MI-001-OLV-1011Y', 'Olive Green', '#5E6846', '10-11Y', 12),
(16, 'MI-002-CRM-67Y', 'Warm Cream', '#F5EEDC', '6-7Y', 10),
(16, 'MI-002-CRM-89Y', 'Warm Cream', '#F5EEDC', '8-9Y', 12),
(17, 'MI-003-NVY-67Y', 'Royal Navy', '#09226C', '6-7Y', 20),
(17, 'MI-003-NVY-89Y', 'Royal Navy', '#09226C', '8-9Y', 18),
(18, 'MI-004-SND-89Y', 'Warm Sand', '#D6C4A3', '8-9Y', 14),
(18, 'MI-004-SND-1011Y', 'Warm Sand', '#D6C4A3', '10-11Y', 12),
(19, 'MI-005-SKY-67Y', 'Slate Blue', '#6C84A6', '6-7Y', 12),
(19, 'MI-005-SKY-89Y', 'Slate Blue', '#6C84A6', '8-9Y', 12),
(20, 'MI-006-CRM-89Y', 'Warm Cream', '#F5EEDC', '8-9Y', 10),
(20, 'MI-006-CRM-1011Y', 'Warm Cream', '#F5EEDC', '10-11Y', 10),

(21, 'VT-001-NVY-45Y', 'Royal Navy', '#09226C', '4-5Y', 10),
(21, 'VT-001-NVY-67Y', 'Royal Navy', '#09226C', '6-7Y', 12),
(21, 'VT-001-NVY-89Y', 'Royal Navy', '#09226C', '8-9Y', 12),
(22, 'VT-002-CRM-67Y', 'Warm Cream', '#F5EEDC', '6-7Y', 8),
(22, 'VT-002-CRM-89Y', 'Warm Cream', '#F5EEDC', '8-9Y', 10),
(22, 'VT-002-CRM-1011Y', 'Warm Cream', '#F5EEDC', '10-11Y', 9)
ON DUPLICATE KEY UPDATE `stock_qty` = VALUES(`stock_qty`);

-- Initial Coupon
INSERT INTO `coupons` (`code`, `discount_type`, `discount_value`, `min_order_amount`, `is_active`) VALUES
('MOWS10', 'percent', 10.00, 999.00, 1)
ON DUPLICATE KEY UPDATE `discount_value` = VALUES(`discount_value`);

-- Editable Site Settings (BRD Sections 4, 5, 17)
INSERT INTO `site_settings` (`setting_key`, `setting_value`) VALUES
('announcement_enabled', '1'),
('announcement_text', 'Free Shipping on Orders Above ₹999 | Little Styles. Big Personalities.'),
('announcement_link', '/new-arrivals'),
('free_shipping_threshold', '999'),
('shipping_flat_rate', '79'),
('show_best_sellers_label', '0'),
('hero_headline_top', 'Little styles.'),
('hero_headline_accent', 'Big personalities.'),
('hero_subtext', 'Discover modern everyday fashion for little explorers.'),
('hero_image', '/assets/hero-mows-banner.jpg'),
('hero_mode', 'split'),
('hero_bg_color', '#FDF7EB'),
('hero_bg_image', ''),
('hero_btn_text', 'Shop New Arrivals'),
('hero_btn_link', '/new-arrivals'),
('hero_btn_bg', '#09226C'),
('hero_btn_text_color', '#FFFFFF'),
('hero_secondary_btn_text', ''),
('hero_secondary_btn_link', '/collections'),
('hero_show_logo', '1'),
('hero_font_family', 'Caveat Brush'),
('hero_banners_json', '[{"id":"main-hero","title":"Main Brand Hero","enabled":true,"mode":"split","image":"/assets/hero-mows-banner.jpg","bg_color":"#FDF7EB","bg_image":"","show_logo":true,"headline_top":"Little styles.","headline_accent":"Big personalities.","subtext":"Discover modern everyday fashion for little explorers.","primary_btn_text":"Shop New Arrivals","primary_btn_link":"/new-arrivals","primary_btn_bg":"#09226C","primary_btn_text_color":"#FFFFFF","secondary_btn_text":"","secondary_btn_link":"/collections"}]'),
('arrivals_btn_text', 'VIEW ALL NEW ARRIVALS'),
('arrivals_btn_link', '/new-arrivals'),
('promo_banner_title', 'Style. Comfort. Play.'),
('promo_banner_image', '/assets/promo-style.jpg'),
('promo_banner_link', '/shop'),
('about_preview_heading', 'WELCOME TO THE WORLD OF MOWS'),
('about_preview_text', 'At MOWS Kids Clothing, we believe every child has a unique personality and deserves a style of their own. Inspired by modern fashion and the colourful spirit of childhood, MOWS brings together contemporary designs and everyday comfort.'),
('about_preview_image', '/assets/about-preview.jpg'),
('about_btn_text', 'DISCOVER OUR STORY'),
('about_btn_link', '/about'),
('quality_btn_link', '/quality'),
('logo_url', '/assets/mows-logo.png'),
('support_email', 'mows22723@gmail.com'),
('support_phone', '+91 9632526052'),
('whatsapp_number', '919632526052'),
('business_name', 'MOWS Kids Clothing'),
('business_address', 'SNK, Paramathi Velur, Namakkal, Tamilnadu - 637213'),
('instagram_url', 'https://instagram.com/mowskids'),
('youtube_url', 'https://youtube.com/@mowskids'),
('facebook_url', 'https://facebook.com/mowskids')
ON DUPLICATE KEY UPDATE `setting_value` = VALUES(`setting_value`);
