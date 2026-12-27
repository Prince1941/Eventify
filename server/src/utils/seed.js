import bcrypt from 'bcryptjs';
import { Event } from '../models/Event.js';
import { Notification } from '../models/Notification.js';
import { Registration } from '../models/Registration.js';
import { User } from '../models/User.js';
import { Venue } from '../models/Venue.js';
import { ensureGamificationSeeded } from '../services/gamificationService.js';
import { ensureActivePassForRegistration } from '../services/passService.js';

const DEFAULT_REQUIRED_FIELDS = [
  'name',
  'email',
  'phone',
  'college',
  'department',
  'academicYear',
  'usn',
];

export async function seedDatabaseIfEmpty() {
  await ensureGamificationSeeded();
  const userCount = await User.countDocuments();
  let demoStudent = await User.findOne({ email: 'student@eventify.com' });
  let demoAdmin = await User.findOne({ email: 'admin@eventify.com' });

  if (userCount === 0) {
    const studentHash = await bcrypt.hash('student123', 10);
    const adminHash = await bcrypt.hash('admin123', 10);

    [demoStudent, demoAdmin] = await User.create([
      {
        name: 'Aarav Sharma',
        email: 'student@eventify.com',
        passwordHash: studentHash,
        role: 'student',
        department: 'Computer Science and Engineering',
        year: '3rd Year',
        phone: '9876543210',
        usn: '1TD24CS001',
        college: 'Eventify Institute of Technology',
        interests: ['Web Development', 'AI & Machine Learning', 'Cloud Computing'],
        skills: ['React', 'JavaScript', 'Node.js'],
      },
      {
        name: 'Dr. Meera Nair',
        email: 'admin@eventify.com',
        passwordHash: adminHash,
        role: 'admin',
        department: 'Student Affairs',
        title: 'Event Coordinator',
      },
    ]);
  }

  const eventCount = await Event.countDocuments();
  if (eventCount === 0) {
    const createdEvents = await Event.create([
      {
        legacyId: 'evt-101',
        title: 'HackSprint 2026: 24-Hour College Hackathon',
        category: 'Technical',
        date: '2026-12-28',
        time: '09:00 AM',
        venue: 'Main Innovation Auditorium',
        organizer: 'ACM Student Chapter',
        capacity: 120,
        registeredCount: 2,
        status: 'Upcoming',
        registrationType: 'team',
        minTeamSize: 2,
        maxTeamSize: 4,
        requireTeamName: true,
        requireTeamLeader: true,
        registrationDeadline: '2026-12-27',
        requiredFields: DEFAULT_REQUIRED_FIELDS,
        allowMultipleTeams: false,
        registrationInstructions:
          'Form a team of 2 to 4 students. Bring your college ID card and laptop for check-in.',
        description:
          'Collaborate in teams of up to 4 to build innovative software prototypes addressing campus and sustainability challenges.',
        createdBy: demoAdmin?._id || null,
      },
      {
        legacyId: 'evt-102',
        title: 'Aura Cultural Night & Band Showcase',
        category: 'Cultural',
        date: '2027-01-15',
        time: '06:00 PM',
        venue: 'Open Air Amphitheatre',
        organizer: 'Cultural Arts Council',
        capacity: 300,
        registeredCount: 0,
        status: 'Upcoming',
        registrationType: 'both',
        minTeamSize: 2,
        maxTeamSize: 6,
        requireTeamName: true,
        requireTeamLeader: true,
        registrationDeadline: '2027-01-12',
        requiredFields: DEFAULT_REQUIRED_FIELDS,
        allowMultipleTeams: false,
        registrationInstructions:
          'Register individually for solo acts or as a team (2–6 members) for group bands and dance showcases.',
        description:
          'An evening of live student bands, classical fusion dance performances, and stage theatre celebrating campus talent.',
        createdBy: demoAdmin?._id || null,
      },
      {
        legacyId: 'evt-103',
        title: 'Hands-on Workshop: Full-Stack AI Web Apps',
        category: 'Workshop',
        date: '2027-01-22',
        time: '02:00 PM',
        venue: 'CS Seminar Hall B-204',
        organizer: 'Google Developer Student Club',
        capacity: 60,
        registeredCount: 0,
        status: 'Upcoming',
        registrationType: 'individual',
        minTeamSize: 1,
        maxTeamSize: 1,
        requireTeamName: false,
        requireTeamLeader: true,
        registrationDeadline: '2027-01-20',
        requiredFields: DEFAULT_REQUIRED_FIELDS,
        allowMultipleTeams: false,
        registrationInstructions:
          'Individual registration only. Please carry your laptop with Node.js pre-installed.',
        description:
          'Learn how to design, build, and deploy modern React applications powered by REST APIs and generative AI tools.',
        createdBy: demoAdmin?._id || null,
      },
      {
        legacyId: 'evt-104',
        title: 'Inter-Departmental Badminton & Table Tennis Open',
        category: 'Sports',
        date: '2027-02-05',
        time: '08:30 AM',
        venue: 'Indoor Sports Complex',
        organizer: 'College Sports Committee',
        capacity: 80,
        registeredCount: 0,
        status: 'Upcoming',
        registrationType: 'both',
        minTeamSize: 2,
        maxTeamSize: 2,
        requireTeamName: true,
        requireTeamLeader: true,
        registrationDeadline: '2027-02-02',
        requiredFields: DEFAULT_REQUIRED_FIELDS,
        allowMultipleTeams: false,
        registrationInstructions:
          'Choose Individual for Singles or Team (2 members) for Doubles.',
        description:
          'Annual knockout tournament open to all undergraduate and postgraduate students across engineering and science departments.',
        createdBy: demoAdmin?._id || null,
      },
      {
        legacyId: 'evt-105',
        title: 'Startup Founders Fireside Chat & Pitch Deck Clinic',
        category: 'Seminar',
        date: '2027-02-18',
        time: '11:00 AM',
        venue: 'Management Block Seminar Room',
        organizer: 'Entrepreneurship Cell (E-Cell)',
        capacity: 100,
        registeredCount: 0,
        status: 'Upcoming',
        registrationType: 'individual',
        minTeamSize: 1,
        maxTeamSize: 1,
        requireTeamName: false,
        requireTeamLeader: true,
        registrationDeadline: '2027-02-16',
        requiredFields: DEFAULT_REQUIRED_FIELDS,
        allowMultipleTeams: false,
        registrationInstructions:
          'Individual entry pass. Bring questions for the Q&A session.',
        description:
          'Alumni founders share practical lessons on validating ideas, building MVPs in college, and pitching to early-stage investors.',
        createdBy: demoAdmin?._id || null,
      },
    ]);

    const regCount = await Registration.countDocuments();
    if (regCount === 0 && demoStudent && createdEvents[0]) {
      const reg = await Registration.create({
        registrationCode: 'REG-2026-1001',
        legacyId: 'reg-1',
        eventId: createdEvents[0]._id,
        submittedBy: demoStudent._id,
        submittedByEmail: demoStudent.email,
        registrationType: 'team',
        teamName: 'Code Warriors',
        teamDescription: 'Building an AI campus sustainability tracker.',
        teamLeader: {
          name: 'Aarav Sharma',
          email: 'student@eventify.com',
          phone: '9876543210',
          usn: '1TD24CS001',
          department: 'Computer Science and Engineering',
          academicYear: '3rd Year',
          college: 'Eventify Institute of Technology',
        },
        members: [
          {
            name: 'Diya Patel',
            email: 'diya.patel@eventify.com',
            phone: '9876501234',
            usn: '1TD24CS014',
            department: 'Artificial Intelligence and Machine Learning',
            academicYear: '3rd Year',
            college: 'Eventify Institute of Technology',
          },
        ],
        participantCount: 2,
        status: 'approved',
        reviewedBy: demoAdmin?._id || null,
      });

      await ensureActivePassForRegistration(reg, demoAdmin?._id || null);

      await Notification.create({
        userId: demoStudent._id,
        type: 'status',
        title: 'Registration Approved',
        message: `Team "Code Warriors" is approved for ${createdEvents[0].title}. Your digital QR pass is ready!`,
        relatedEventId: createdEvents[0]._id,
        relatedRegistrationId: reg._id,
      });
    }
  }

  const venueCount = await Venue.countDocuments();
  if (venueCount === 0) {
    await Venue.create([
      {
        name: 'Main Innovation Auditorium',
        building: 'Academic Block A',
        location: 'Ground Floor, Central Wing',
        capacity: 350,
        equipment: ['4K Laser Projector', 'Line-Array PA System', 'Dual Wireless Mics', 'Live Stream Rig'],
        facilities: ['Air Conditioning', 'Wheelchair Accessible', 'Backstage Green Room', 'High-Speed Wi-Fi'],
        status: 'active',
        createdBy: demoAdmin?._id || null,
      },
      {
        name: 'CS Seminar Hall B-204',
        building: 'Computer Science Block',
        location: '2nd Floor, East Corridor',
        capacity: 120,
        equipment: ['Smart Interactive Board', 'Podium Mic', 'Dual Projectors'],
        facilities: ['Air Conditioning', 'High-Speed Wi-Fi', 'Power Outlets at Every Row'],
        status: 'active',
        createdBy: demoAdmin?._id || null,
      },
      {
        name: 'Open Air Amphitheatre',
        building: 'Campus Plaza',
        location: 'Central Lawn',
        capacity: 500,
        equipment: ['Stage Truss Lighting', 'Outdoor Sound Console'],
        facilities: ['Open Air Seating', 'Food Stall Perimeter', 'Night Floodlights'],
        status: 'active',
        createdBy: demoAdmin?._id || null,
      },
      {
        name: 'Indoor Sports Complex',
        building: 'Sports & Recreation Center',
        location: 'North Campus',
        capacity: 200,
        equipment: ['Digital Scoreboard', 'Referee Sound System'],
        facilities: ['Locker Rooms', 'First Aid Station', 'Spectator Gallery'],
        status: 'active',
        createdBy: demoAdmin?._id || null,
      },
    ]);
  }
}
