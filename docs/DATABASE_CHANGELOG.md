# DATABASE CHANGELOG — AstroLogical Solutions

**Engine:** MySQL · **ORM:** Prisma 5.22 · **Schema:** `backend/prisma/schema.prisma`
**Code state:** `ecc0be4` · **Migrations on disk:** 24 · **Pending in production:** 2

---

## 1. Current shape

**38 models, 11 enums.**

Models: User, RefreshToken, Astrologer, Order, OrderItem, OrderItemOption, Payment, Category, Subcategory, Product, ProductVideo, ProductFaq, Coupon, Review, ProductOptionGroup, ProductOptionChoice, ProductImage, Address, EmailLog, Blog, VaidikVidhyaSubmission, ContactSubmission, OrderTracking, ProductOnDemandSubmission, ConsultationService, Consultant, ConsultantAvailability, ConsultantService, ConsultationBooking, Announcement, PhoneOtp, StoreSettings, MobileNumerologyRule, MobileNumerologyReport, RudrakshaReport, MobileNumberRequest, NewsletterSubscriber, WishlistItem.

Enums: Role, OrderStatus, ProductStatus, PaymentMethod, OptionSelectionType, BlogStatus, CouponDiscountType, CouponApplicability, PaymentStatus, ConsultationCategory, ConsultationBookingStatus.

**No wallet, ledger or transaction-balance table exists.** A stored-value wallet is new schema, not a modification.

---

## 2. Migration history (24)

| # | Migration | Purpose |
|---|---|---|
| 1 | `20260705171429_init` | base schema |
| 2 | `20260705172401_add_phone` | user phone |
| 3 | `20260705174251_add_category` | categories |
| 4 | `20260705175155_add_products_and_subcategories` | catalogue |
| 5 | `20260709182626_refactor_product_model` | product reshape |
| 6 | `20260908223513_switch_payment_gateway_to_payu` | PayU |
| 7 | `20260914055805_add_shiprocket_fields` | shipping |
| 8 | `20261003120000_add_consultations` | consultation domain |
| 9 | `20261003180000_add_category_visibility` | catalogue visibility |
| 10 | `20261003200000_add_announcements` | announcement bar |
| 11 | `20261004100000_add_phone_otp_and_login_coupons` | OTP + login reward |
| 12 | `20261004180000_add_order_self_service_and_store_settings` | self-service, settings |
| 13 | `20261005100000_add_cod_advance` | COD advance |
| 14 | `20261005200000_add_product_mrp` | MRP |
| 15 | `20261005210000_add_mobile_numerology` | numerology |
| 16 | `20261006100000_add_mobile_number_requests` | number requests |
| 17 | `20261016100000_add_rudraksha_reports` | rudraksha reports |
| 18 | `20261018100000_add_product_faqs` | product FAQs |
| 19 | `20261019100000_add_option_group_conditions` | conditional options |
| 20 | `20261020100000_checkout_rto_features` | checkout/RTO |
| 21 | `20261101100000_add_subcategory_image` | subcategory images |
| 22 | `20261201100000_add_product_videos` | product video |
| 23 | `20261216120000_add_newsletter_and_wishlist` | **PENDING** |
| 24 | `20261216140000_add_material_and_bracelet_sizes` | **PENDING** |

---

## 3. Pending migrations — impact analysis

### #23 `add_newsletter_and_wishlist`
```sql
CREATE TABLE newsletter_subscribers (id, email UNIQUE, source, is_active, unsubscribed_at, created_at, updated_at);
CREATE TABLE wishlist_items (id, user_id FK→users ON DELETE CASCADE, product_id FK→products ON DELETE CASCADE, created_at, UNIQUE(user_id, product_id));
```

- **Additive only.** No existing table altered, no column dropped, no data touched.
- Creates 2 tables, 2 foreign keys, 3 indexes.
- Rollback: `DROP TABLE wishlist_items; DROP TABLE newsletter_subscribers;` (safe — nothing else references them).
- Without it: `/newsletter` and `/wishlist` return 503.

### #24 `add_material_and_bracelet_sizes`
```sql
ALTER TABLE products ADD COLUMN bracelet_sizes VARCHAR(100) NULL,
                     ADD COLUMN material VARCHAR(120) NULL;
```

- **Additive, nullable.** Existing rows keep `NULL`; no backfill needed, no default required.
- On a large `products` table this is an online DDL; on MySQL 8 with InnoDB it is instant for nullable columns without a default.
- Rollback: `ALTER TABLE products DROP COLUMN bracelet_sizes, DROP COLUMN material;`
- Without it: product create/update will fail if these fields are sent.

---

## 4. Data-integrity rules

| Rule | Where enforced |
|---|---|
| Order pricing is server-authoritative | `orderItemPricing.js` |
| Coupon single-use and usage count | `coupon.service.js` + `usedCount` |
| Stock decrement tied to payment success | `payment.controller.js` |
| Cascade deletes on child rows | `onDelete: Cascade` in schema |
| Refresh tokens stored hashed | `refreshTokenService` |
| OTP stored hashed, never plaintext | `PhoneOtp.codeHash` |

---

## 5. Rules for future schema work

1. Additive migrations first; destructive changes need a written plan and a dump.
2. Never reset a production database.
3. Every multi-step write runs in a transaction.
4. Every new table gets a `created_at`; money tables also get an explicit `currency`.
5. A wallet, if approved, needs: `wallet_accounts`, `wallet_transactions` (append-only ledger), idempotency keys, and reconciliation against gateway settlements.
