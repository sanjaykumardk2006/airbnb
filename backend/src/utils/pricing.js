export function calculateBookingQuote(listing, { nights = 2, guests = 2, paySchedule = 'full' } = {}) {
  const isStay = !listing.pillar || listing.pillar === 'homes';
  const safeNights = isStay ? Math.max(1, Math.min(90, Math.round(Number(nights) || 2))) : 1;
  const safeGuests = Math.max(1, Math.min(listing.guests || 16, Math.round(Number(guests) || 1)));

  const unitCount = isStay ? safeNights : safeGuests;
  const baseSubtotalInr = listing.pricePerNight * unitCount;

  // Weekly stay discount (10% for 7+ nights on Homes)
  const discountInr = isStay && safeNights >= 7 ? Math.round(baseSubtotalInr * 0.1) : 0;
  const discountedSubtotal = baseSubtotalInr - discountInr;

  const cleaningFeeInr = isStay ? 850 : 0;
  const serviceFeeInr = Math.round(discountedSubtotal * 0.14);
  const taxableAmountInr = discountedSubtotal + cleaningFeeInr;
  const gstInr = Math.round(taxableAmountInr * 0.12);
  const cgstInr = Math.round(gstInr / 2);
  const sgstInr = gstInr - cgstInr;
  const totalInr = discountedSubtotal + cleaningFeeInr + serviceFeeInr + gstInr;

  const isSplit = paySchedule === 'part' || paySchedule === 'split';
  const dueNowInr = isSplit ? Math.round(totalInr * 0.5) : totalInr;
  const balanceLaterInr = Math.max(0, totalInr - dueNowInr);

  return {
    listingId: listing.id,
    unitLabel: isStay ? 'night' : listing.priceUnit || 'guest',
    unitCount,
    nights: safeNights,
    guests: safeGuests,
    pricePerUnitInr: listing.pricePerNight,
    baseSubtotalInr,
    discountInr,
    cleaningFeeInr,
    serviceFeeInr,
    gstInr,
    cgstInr,
    sgstInr,
    totalInr,
    paySchedule,
    dueNowInr,
    balanceLaterInr,
  };
}

export function buildGstReceipt(trip, user) {
  const quote = calculateBookingQuote(trip.listing, {
    nights: trip.nights,
    guests: trip.guests,
    paySchedule: trip.paidNowInr && trip.paidNowInr < trip.totalInr ? 'part' : 'full',
  });

  return {
    invoiceNumber: `INV-IN-${trip.confirmationCode || trip.id.slice(-6).toUpperCase()}`,
    issuedAt: trip.bookedAt || new Date().toISOString(),
    sacCode: '996311',
    supplier: {
      name: 'Airbnb India Accommodation Marketplace',
      gstin: '29AABCA9999K1Z2',
      state: 'Karnataka (29)',
    },
    recipient: {
      name: user?.name || 'Guest',
      contact: user?.contact || '',
      gstin: trip.gstNumber || trip.gstin || null,
    },
    reservation: {
      confirmationCode: trip.confirmationCode,
      listingTitle: trip.listing.fullTitle || trip.listing.title,
      city: trip.listing.city,
      dates:
        trip.checkInLabel && trip.checkOutLabel
          ? `${trip.checkInLabel} – ${trip.checkOutLabel}`
          : trip.listing.dateLabel,
      nights: trip.nights,
      guests: trip.guests,
      status: trip.status || 'confirmed',
    },
    amounts: quote,
  };
}
