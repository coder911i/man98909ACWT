// Idempotent seed for the consultation catalogue.
//   node prisma/seedConsultations.js            -> create any missing services
//   node prisma/seedConsultations.js --sample   -> also add a demo consultant
//   node prisma/seedConsultations.js --refresh=mobile-number-analysis
//                                               -> overwrite the page content of the named
//                                                  service(s) with the catalogue version
//                                                  (comma-separate several slugs)
// Services are matched by slug and only created when missing, so copy edited
// in the admin panel is never overwritten - except for slugs named in --refresh.
const { PrismaClient } = require('@prisma/client');
const { services } = require('../src/data/consultationCatalog');

const prisma = new PrismaClient();

async function main() {
  const refreshArg = process.argv.find((a) => a.startsWith('--refresh='));
  const refresh = new Set(refreshArg ? refreshArg.slice('--refresh='.length).split(',').filter(Boolean) : []);

  let created = 0;
  for (const s of services) {
    const existing = await prisma.consultationService.findUnique({ where: { slug: s.slug } });
    if (existing) {
      if (refresh.has(s.slug)) {
        await prisma.consultationService.update({ where: { slug: s.slug }, data: { content: s.content } });
        console.log(`Refreshed page content: ${s.slug}`);
      }
      continue;
    }
    await prisma.consultationService.create({ data: s });
    created += 1;
  }
  console.log(`Services: ${created} created, ${services.length - created} already present.`);

  if (process.argv.includes('--sample')) {
    const slug = 'demo-consultant';
    const exists = await prisma.consultant.findUnique({ where: { slug } });
    if (!exists) {
      const all = await prisma.consultationService.findMany({ select: { id: true } });
      await prisma.consultant.create({
        data: {
          name: 'Demo Consultant',
          slug,
          headline: 'Vedic Astrologer & Numerologist',
          bio: 'Sample profile for testing the booking funnel. Delete it from the admin panel before going live.',
          experienceYears: 10,
          specialisations: ['Birth Chart', 'Numerology', 'Vastu'],
          languages: ['Hindi', 'English'],
          defaultFee: 501,
          durationMinutes: 15,
          availability: {
            create: [1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: '10:00', endTime: '18:00' }))
          },
          services: { create: all.map((a) => ({ serviceId: a.id })) }
        }
      });
      console.log('Demo consultant created.');
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
