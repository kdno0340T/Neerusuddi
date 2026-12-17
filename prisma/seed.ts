import { hash } from "@node-rs/argon2";
import {
  AdminRole,
  ComplaintCategory,
  ComplaintStatus,
  PrismaClient,
  TripStatus,
} from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Static Mangaluru localities and delivery points geocoded once via OpenStreetMap Nominatim.
 * Never call a geocoder at runtime.
 */
const MANGALURU_AREAS = [
  {
    name: "Kadri",
    slug: "kadri",
    codePrefix: "KDR",
    centroidLat: 12.8897288,
    centroidLng: 74.8501424,
    adminName: "Raghavendra Rao",
    adminPhone: "+919845011001",
    deliveryPoints: [
      { name: "Kadri Park", lat: 12.8891045, lng: 74.856202 },
      { name: "Kadri Temple Junction", lat: 12.8842294, lng: 74.8530295 },
      { name: "Mallikatte Circle", lat: 12.8783034, lng: 74.8553269 },
    ],
  },
  {
    name: "Kankanady",
    slug: "kankanady",
    codePrefix: "KNK",
    centroidLat: 12.8646481,
    centroidLng: 74.8600033,
    adminName: "Sunita D'Souza",
    adminPhone: "+919845011002",
    deliveryPoints: [
      { name: "Father Muller Hospital Gate", lat: 12.8662409, lng: 74.8597377 },
      { name: "Pumpwell Circle", lat: 12.8696153, lng: 74.86606 },
    ],
  },
  {
    name: "Bejai",
    slug: "bejai",
    codePrefix: "BEJ",
    centroidLat: 12.893716,
    centroidLng: 74.8415046,
    adminName: "Prashanth Shetty",
    adminPhone: "+919845011003",
    deliveryPoints: [
      { name: "Bejai Church Junction", lat: 12.8840049, lng: 74.846583 },
      { name: "KSRTC Bus Stand Bejai", lat: 12.8852779, lng: 74.8417064 },
    ],
  },
  {
    name: "Kulshekar",
    slug: "kulshekar",
    codePrefix: "KLS",
    centroidLat: 12.8906704,
    centroidLng: 74.8887997,
    adminName: "Kavitha Alva",
    adminPhone: "+919845011004",
    deliveryPoints: [
      { name: "Nanthoor Junction", lat: 12.8847697, lng: 74.8607701 },
      { name: "Bikarnakatte Circle", lat: 12.8850245, lng: 74.8669178 },
    ],
  },
  {
    name: "Surathkal",
    slug: "surathkal",
    codePrefix: "SRT",
    centroidLat: 12.9902433,
    centroidLng: 74.8053518,
    adminName: "Harish Poojary",
    adminPhone: "+919845011005",
    deliveryPoints: [
      { name: "Surathkal Market", lat: 12.9883383, lng: 74.80201 },
      { name: "NITK Surathkal Gate", lat: 13.011191, lng: 74.7960578 },
    ],
  },
  {
    name: "Adyar",
    slug: "adyar",
    codePrefix: "ADY",
    centroidLat: 12.8686235,
    centroidLng: 74.9292875,
    adminName: "Deepak Bhat",
    adminPhone: "+919845011006",
    deliveryPoints: [
      { name: "Adyar Falls Road", lat: 12.8726515, lng: 74.9343099 },
      { name: "Kannur Junction", lat: 12.8693106, lng: 74.9054921 },
    ],
  },
] as const;

const WATER_SOURCES = [
  "Thumbe Vented Dam",
  "Bendoor Overhead Tank",
  "Padil Water Treatment Plant",
  "Panambur Sump",
];

const DRIVER_NAMES = [
  "Mahesh Gowda",
  "Ramesh Nayak",
  "Suresh Salian",
  "Ganesh Acharya",
  "Umesh Kotian",
  "Dinesh Bhandary",
  "Yogesh Kulal",
  "Lokesh Amin",
  "Satish Bangera",
  "Naresh Shenoy",
  "Girish Hegde",
  "Prakash Kamath",
];

const RESIDENT_NAMES = [
  "Ananya Pai",
  "Karthik Prabhu",
  "Meera Kini",
  "Vikram Ullal",
  "Shwetha Shenoy",
  "Nithin Acharya",
  "Divya Rao",
  "Rohit Fernandes",
];

const COMPLAINT_CATEGORIES: ComplaintCategory[] = [
  ComplaintCategory.NO_SUPPLY,
  ComplaintCategory.INSUFFICIENT_WATER,
  ComplaintCategory.TANKER_LATE,
  ComplaintCategory.TANKER_NOT_ARRIVED,
  ComplaintCategory.WATER_QUALITY,
  ComplaintCategory.OTHER,
];

function daysAgo(days: number, hourOffset = 9): Date {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  d.setUTCHours(hourOffset, 0, 0, 0);
  return d;
}

async function main() {
  console.log("Seeding Neerusuddi Mangaluru pilot database...");

  // Clear existing data in dependency order for idempotent re-seeding
  await prisma.complaintEvent.deleteMany();
  await prisma.complaint.deleteMany();
  await prisma.tripEvent.deleteMany();
  await prisma.tripDeliveryPoint.deleteMany();
  await prisma.tankerTrip.deleteMany();
  await prisma.tanker.deleteMany();
  await prisma.deliveryPoint.deleteMany();
  await prisma.admin.deleteMany();
  await prisma.area.deleteMany();

  const demoPasswordHash = await hash("Neeru@2026", {
    algorithm: 2, // Algorithm.Argon2id
  });

  // Super Admin
  await prisma.admin.create({
    data: {
      adminCode: "MNG-SUP-01",
      fullName: "Mangaluru Municipal Control",
      phone: "+919845000001",
      passwordHash: demoPasswordHash,
      role: AdminRole.SUPER_ADMIN,
      areaId: null,
      isActive: true,
      mustChangePassword: false,
    },
  });

  let ticketCounter = 1;
  let driverIdx = 0;

  for (let areaIdx = 0; areaIdx < MANGALURU_AREAS.length; areaIdx++) {
    const areaSpec = MANGALURU_AREAS[areaIdx]!;

    const area = await prisma.area.create({
      data: {
        name: areaSpec.name,
        slug: areaSpec.slug,
        city: "Mangaluru",
        district: "Dakshina Kannada",
        state: "Karnataka",
        centroidLat: areaSpec.centroidLat,
        centroidLng: areaSpec.centroidLng,
        isActive: true,
      },
    });

    const deliveryPoints = [];
    for (const dp of areaSpec.deliveryPoints) {
      const createdDp = await prisma.deliveryPoint.create({
        data: {
          areaId: area.id,
          name: dp.name,
          lat: dp.lat,
          lng: dp.lng,
        },
      });
      deliveryPoints.push(createdDp);
    }

    const admin = await prisma.admin.create({
      data: {
        adminCode: `MNG-${areaSpec.codePrefix}-01`,
        fullName: areaSpec.adminName,
        phone: areaSpec.adminPhone,
        passwordHash: demoPasswordHash,
        role: AdminRole.AREA_ADMIN,
        areaId: area.id,
        isActive: true,
        mustChangePassword: false,
      },
    });

    // 2 Tankers per area
    const tankers = [];
    for (let t = 0; t < 2; t++) {
      const regNum = `KA-19-G-${String(4100 + areaIdx * 10 + t)}`;
      const tanker = await prisma.tanker.create({
        data: {
          registrationNo: regNum,
          driverName: DRIVER_NAMES[driverIdx % DRIVER_NAMES.length]!,
          driverPhone: `+9197400${String(10000 + driverIdx)}`,
          capacityLitres: t === 0 ? 10000 : 12000,
          areaId: area.id,
          isActive: true,
        },
      });
      tankers.push(tanker);
      driverIdx++;
    }

    // 10 Historical / Active trips per area across the last 21 days
    const createdTrips = [];
    for (let tripNum = 0; tripNum < 10; tripNum++) {
      const tanker = tankers[tripNum % tankers.length]!;
      const daysBack = tripNum === 9 ? 0 : Math.max(1, 20 - tripNum * 2);
      const scheduledAt = daysAgo(daysBack, 4 + (tripNum % 5));
      const etaAt = new Date(scheduledAt.getTime() + 45 * 60 * 1000);

      let status: TripStatus = TripStatus.COMPLETED;
      let delayReason: string | null = null;

      if (tripNum === 9) {
        // Distinct active/today trip states across areas
        if (areaIdx === 0) {
          status = TripStatus.DISPATCHED;
        } else if (areaIdx === 1) {
          status = TripStatus.DELAYED;
          delayReason = `Road work near ${deliveryPoints[0]!.name}`;
        } else if (areaIdx === 2) {
          status = TripStatus.SCHEDULED;
        } else if (areaIdx === 4) {
          status = TripStatus.ARRIVED;
        } else {
          status = TripStatus.COMPLETED;
        }
      } else if (areaIdx <= 1 && (tripNum === 6 || tripNum === 7 || tripNum === 8)) {
        // High-severity areas: 3 recent delayed/cancelled trips
        status = tripNum === 6 ? TripStatus.CANCELLED : TripStatus.DELAYED;
        delayReason =
          status === TripStatus.CANCELLED
            ? "Tanker maintenance required at depot"
            : `Traffic congestion near ${deliveryPoints[0]!.name}`;
      } else if ((areaIdx === 2 || areaIdx === 3) && tripNum === 8) {
        // Medium-severity areas: 1 recent delayed trip
        status = TripStatus.DELAYED;
        delayReason = `Pipe repair detour near ${deliveryPoints[0]!.name}`;
      }

      const currentStop =
        status === TripStatus.DISPATCHED ||
        status === TripStatus.ARRIVED ||
        status === TripStatus.COMPLETED
          ? deliveryPoints[0]!
          : null;

      const liveLat =
        areaIdx === 0 && status === TripStatus.DISPATCHED
          ? 12.8872
          : currentStop
            ? currentStop.lat
            : area.centroidLat;
      const liveLng =
        areaIdx === 0 && status === TripStatus.DISPATCHED
          ? 74.8535
          : currentStop
            ? currentStop.lng
            : area.centroidLng;

      const trip = await prisma.tankerTrip.create({
        data: {
          tankerId: tanker.id,
          areaId: area.id,
          createdByAdminId: admin.id,
          sourceName: WATER_SOURCES[(areaIdx + tripNum) % WATER_SOURCES.length]!,
          volumeLitres: tanker.capacityLitres,
          scheduledAt,
          etaAt,
          status,
          delayReason,
          currentLat: liveLat,
          currentLng: liveLng,
          lastLocationAt: status === TripStatus.DISPATCHED ? new Date() : etaAt,
          currentDeliveryPointId: currentStop?.id ?? null,
          notes:
            status === TripStatus.COMPLETED
              ? "Delivered full load across scheduled stops."
              : null,
        },
      });
      createdTrips.push(trip);

      // Add planned stops via TripDeliveryPoint
      for (let s = 0; s < deliveryPoints.length; s++) {
        const dp = deliveryPoints[s]!;
        await prisma.tripDeliveryPoint.create({
          data: {
            tripId: trip.id,
            deliveryPointId: dp.id,
            stopOrder: s + 1,
            arrivedAt:
              status === TripStatus.COMPLETED
                ? new Date(etaAt.getTime() + s * 15 * 60 * 1000)
                : status === TripStatus.DISPATCHED && s === 0
                  ? new Date()
                  : null,
          },
        });
      }

      // Append TripEvent audit trail
      await prisma.tripEvent.create({
        data: {
          tripId: trip.id,
          adminId: admin.id,
          type: "CREATED",
          fromStatus: null,
          toStatus: TripStatus.SCHEDULED,
          note: "Trip scheduled in pilot log.",
          createdAt: scheduledAt,
        },
      });

      if (status !== TripStatus.SCHEDULED) {
        await prisma.tripEvent.create({
          data: {
            tripId: trip.id,
            adminId: admin.id,
            type: "STATUS_CHANGED",
            fromStatus: TripStatus.SCHEDULED,
            toStatus: status,
            note: delayReason ?? `Status updated to ${status}.`,
            createdAt: new Date(scheduledAt.getTime() + 10 * 60 * 1000),
          },
        });
      }
    }

    // 8 Historical complaints per area across the last 21 days
    // High severity (areaIdx 0,1): 6 unresolved in last 14d
    // Medium severity (areaIdx 2,3): 2-3 unresolved in last 14d
    // Near-zero severity (areaIdx 4,5): 0-1 unresolved in last 14d
    for (let c = 0; c < 8; c++) {
      const dp = deliveryPoints[c % deliveryPoints.length]!;
      const category = COMPLAINT_CATEGORIES[c % COMPLAINT_CATEGORIES.length]!;
      const daysBack = c < 2 ? 18 - c * 2 : 12 - (c - 2) * 2;
      const createdAt = daysAgo(Math.max(0, daysBack), 6 + (c % 6));

      let status: ComplaintStatus;
      if (areaIdx <= 1) {
        // High severity: 6 recent unresolved (c=2..7)
        if (c < 2) status = ComplaintStatus.RESOLVED;
        else if (c === 2) status = ComplaintStatus.IN_PROGRESS;
        else if (c === 3) status = ComplaintStatus.ACKNOWLEDGED;
        else status = ComplaintStatus.OPEN;
      } else if (areaIdx === 2 || areaIdx === 3) {
        // Medium severity: 2-3 recent unresolved
        if (c < 5) status = ComplaintStatus.RESOLVED;
        else if (c === 5) status = ComplaintStatus.IN_PROGRESS;
        else if (c === 6) status = ComplaintStatus.OPEN;
        else status = areaIdx === 2 ? ComplaintStatus.OPEN : ComplaintStatus.RESOLVED;
      } else {
        // Near-zero severity: 0 (Adyar) or 1 (Surathkal) recent unresolved
        if (areaIdx === 4 && c === 7) status = ComplaintStatus.OPEN;
        else if (c === 6) status = ComplaintStatus.REJECTED;
        else status = ComplaintStatus.RESOLVED;
      }

      const ticketNo = `WL-2026-${String(ticketCounter).padStart(6, "0")}`;
      ticketCounter++;

      const jitterLat = (c % 3 - 1) * 0.0012;
      const jitterLng = ((c + 1) % 3 - 1) * 0.0012;

      const isResolved = status === ComplaintStatus.RESOLVED;
      const isRejected = status === ComplaintStatus.REJECTED;

      const complaint = await prisma.complaint.create({
        data: {
          ticketNo,
          areaId: area.id,
          deliveryPointId: dp.id,
          tripId: createdTrips[c % createdTrips.length]!.id,
          category,
          description: `Water supply issue reported near ${dp.name} (${area.name}).`,
          contactName: RESIDENT_NAMES[c % RESIDENT_NAMES.length]!,
          contactPhone: `+9198451${String(10000 + ticketCounter)}`,
          lat: dp.lat + jitterLat,
          lng: dp.lng + jitterLng,
          status,
          resolutionNote: isResolved
            ? `Additional tanker dispatched to ${dp.name}.`
            : isRejected
              ? "Duplicate report for an already served stop."
              : null,
          resolvedAt:
            isResolved || isRejected
              ? new Date(createdAt.getTime() + 4 * 60 * 60 * 1000)
              : null,
          handledByAdminId:
            status !== ComplaintStatus.OPEN ? admin.id : null,
          createdAt,
        },
      });

      await prisma.complaintEvent.create({
        data: {
          complaintId: complaint.id,
          adminId: null,
          type: "SUBMITTED",
          fromStatus: null,
          toStatus: ComplaintStatus.OPEN,
          publicNote: "Complaint received and queued for area administrator.",
          createdAt,
        },
      });

      if (status !== ComplaintStatus.OPEN) {
        await prisma.complaintEvent.create({
          data: {
            complaintId: complaint.id,
            adminId: admin.id,
            type: "STATUS_CHANGED",
            fromStatus: ComplaintStatus.OPEN,
            toStatus: status,
            publicNote: isResolved
              ? `Resolved: additional tanker dispatched to ${dp.name}.`
              : isRejected
                ? "Closed as duplicate report."
                : "Area administrator is reviewing tanker allocation.",
            internalNote: "Seeded pilot complaint event.",
            createdAt: new Date(createdAt.getTime() + 2 * 60 * 60 * 1000),
          },
        });
      }
    }
  }

  console.log("Seed complete: 6 areas, 7 admins, 12 tankers, 60 trips, 48 complaints.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
