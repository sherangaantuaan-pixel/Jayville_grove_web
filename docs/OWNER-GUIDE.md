# Jay Ville Grove — Owner's guide to the booking dashboard

Everything you do day to day happens at **your-website/admin**. Sign in with your email and password. The dashboard works on a phone.

> **The golden rules**
> - A guest's *request* is not a booking until **you approve it**.
> - Money only counts as *received* when **you or your manager record it**.
> - Nothing is sent to a guest until **you press Send email** (or *I sent it myself — mark as sent* after sending it on WhatsApp).
> - Airbnb and Booking.com calendars are **not instant**. Before approving, glance at the warning on the request, and press **Sync now** if in doubt.

---

## E. Connecting Airbnb and Booking.com calendars

Until a link is added, each platform shows **"Awaiting calendar URL"** on **Channel Integrations**. The website still accepts requests, and tells guests that you will confirm availability personally.

This is a two-way link, done once per platform:

### 1. Bring Airbnb and Booking.com bookings **into** your dashboard

**Airbnb**
1. On airbnb.com (as host) → **Listings** → Jay Ville Grove → **Availability** → **Connect calendars** (sometimes called *Calendar sync*).
2. Choose **Export calendar** and copy the link. It starts with `https://www.airbnb.com/calendar/ical/…`.
3. In your dashboard → **Channel Integrations** → Airbnb card → paste the link → **Save link** → **Sync now**.

**Booking.com**
1. In the Booking.com Extranet → **Rates & Availability** → **Sync calendars** → **Add calendar connection**.
2. Copy the **export** link. It is on `admin.booking.com`.
3. In your dashboard → **Channel Integrations** → Booking.com card → paste → **Save link** → **Sync now**.

After syncing, their booked dates appear on your **Availability Calendar**, marked as Airbnb or Booking.com, and become unavailable on your website. The message under each card tells you how many dates were imported.

> Only Airbnb and Booking.com links are accepted, for safety. **Test link** checks a link without importing anything. **Disconnect** removes the link and releases that platform's imported dates.

### 2. Send your direct bookings **out to** Airbnb and Booking.com

1. Still on **Channel Integrations**, press **Create export link**. Copy it straight away: for security it is shown only once.
2. **Airbnb:** Availability → Connect calendars → **Import calendar** → paste the link → name it "Jay Ville Grove website".
3. **Booking.com:** Sync calendars → **Import calendar** → paste the link.
4. Create a separate export link for each platform, so you can revoke one without affecting the other.

Your direct bookings and blocked dates then appear on those platforms as "Not available". No guest names or details are shared.

### What to expect
- Airbnb and Booking.com refresh imported calendars on their own schedule, often every few hours. Your dashboard checks theirs on its scheduled sync, and whenever you press **Sync now**.
- If a calendar hasn't synced for a while, its card shows **Out of date** and approvals warn you.
- If two bookings ever overlap, the Availability Calendar shows **Possible double booking**. It never deletes anything; you decide what to do.
- Prices, messages and reviews on Airbnb and Booking.com are **not** connected. Calendar links only share dates.

---

## F. Owner operating guide

### Every morning (2 minutes)
1. Open **Overview**: today's arrivals and departures, new requests waiting for you, balances due, and tips (each tip says why it appears).
2. If any calendar shows *Out of date*, open **Channel Integrations** → **Sync now**.

### When a booking request arrives
It appears on the Overview and under **Reservations** as *Request pending* (and is emailed to you once email delivery is set up).

1. Open the request: dates, guests, contact details, message and price estimate.
2. Check the warnings. They tell you if Airbnb or Booking.com isn't connected or is out of date.
3. Choose:
   - **Approve — await payment**: you want a deposit first. The dates are held now.
   - **Confirm booking**: no deposit needed, or already paid.
   - **Decline request**: nothing is held. The guest is not told until you send the draft message.
4. A message to the guest is prepared as a **draft** in the reservation. Read it, then press **Send email**, or send it yourself on WhatsApp and press **I sent it myself — mark as sent**.

If the dates were taken in the meantime, approval is refused and the reason is shown. Nothing double-books.

### Phone, walk-in and OTA bookings
**Reservations → New reservation.** Choose the source (Direct website, Airbnb, Booking.com, Manual for phone and walk-in bookings, or Other), enter the dates, guest, total and any commission. Save it as **Confirmed** (holds the dates, after a conflict check) or **Pending**.

Adding an Airbnb or Booking.com booking here is how you record its **money**. The calendar link only tells us the dates are taken, never the price.

### Payments
Inside a reservation → **Payments**: enter the amount, method (cash, bank transfer, card terminal, online payment, other) and reference, then **Record**.

- The balance updates immediately.
- Refunds are recorded the same way and can't exceed what was paid.
- Only the owner can **Remove** a payment entry, and the removal is written to the audit log.

### Blocking dates (family use, repairs)
**Availability Calendar → Block these dates**, with a reason. Blocked dates disappear from the website and go out on your export link. You can't block over a confirmed stay.

### Changing or cancelling a stay
In the reservation: **Move stay** (re-checked for conflicts; cleaning tasks move automatically) or **Cancel reservation** (dates are freed; automatic cleaning tasks are cancelled). Record any refund under Payments.

### Check-in and check-out
Press **Mark checked in** on arrival and **Mark checked out** on departure. Reports count the stay either way, but this keeps the Overview accurate.

### Housekeeping and maintenance
- Holding or confirming a stay creates two cleaning tasks automatically: **Prepare villa for arrival** (the day before arrival) and **Turnover clean after checkout** (on check-out day).
- On **Housekeeping**, assign each task to a staff member. They sign in on their phone, see **only their own tasks**, tick the checklist and mark it done.
- **Maintenance:** log a problem (e.g. pool pump), set its priority, assign it, and close it when fixed.
- **Inventory:** track linen, toiletries, pool chemicals and gas. Set a reorder level and the Overview suggests restocking when stock reaches it.

### Expenses and reports
- **Revenue & Expenses:** add each expense with its category (cleaning, utilities, pool maintenance, repairs, supplies, staff payments, marketing, OTA commission, other).
- **Reports:** month by month, showing occupancy, average nightly rate, revenue, commission, expenses and profit. Everything is calculated from what you recorded; nothing is estimated from calendar links. **Export CSV** opens in Excel or Google Sheets for your accountant.

### Prices and rules (**Property Settings**, owner only)
- Base and weekend nightly rate, cleaning fee, extra-guest fee, service charge and tax %, deposit %.
- Minimum and maximum nights, maximum guests, turnaround days between stays, how far ahead guests may request.
- **Seasonal rates** (e.g. December holidays) and **length-of-stay discounts** (e.g. 7+ nights −10%).
- Until a rate is entered, guests see "request a quotation" instead of a price.
- WhatsApp number (once verified), notification email, house rules.
- Untick **Accept online booking requests** to pause requests at any time; guests are pointed to the inquiry form instead.

### Your team (**Staff & Access**)
Invite people by email and choose a role:

| Role | Can |
|---|---|
| **Owner** | Everything, including prices, calendar links and team |
| **Manager** | Reservations, guests, payments, expenses, reports, cleaning, maintenance, inventory, message templates |
| **Staff** | Only the cleaning and maintenance tasks assigned to them, and view inventory |

They receive an email to set their password. To remove someone, set them to **Deactivate**. Nobody can sign up on their own.

### Messages
**Property Settings → Message templates** holds the wording for confirmations, deposit requests, arrival details and thank-you notes. Placeholders such as `{{guest_name}}`, `{{reference}}`, `{{check_in}}`, `{{check_out}}` and `{{total}}` are filled in automatically. Every message is a draft until a person approves it.

### If something looks wrong
- **A date shows unavailable but shouldn't:** check the Availability Calendar for its source (a booking, a block, or Airbnb/Booking.com). Imported dates change only on Airbnb or Booking.com themselves.
- **A sync failed:** the card says why. Your previously imported dates are **kept**, so nothing is lost; try **Test link**, or paste a fresh link from the platform.
- **Forgot password:** on the sign-in page → *Forgot your password?*
