window.UtsavMockData = (function () {
  function createInitialState() {
    const marbleNames = [
      'Subhamoy Patra', 'Aniket Bose', 'Rituparna Roy', 'Debolina Saha', 'Soumya Chatterjee',
      'Niladri Naskar', 'Poulomi Mondal', 'Arghya Sen', 'Srijita Das', 'Tathagata Ghosh',
      'Koushik Halder', 'Debarati Paul', 'Sayanika Sarkar', 'Avik Biswas', 'Piyali Banerjee',
      'Soham Dutta', 'Rupsa Karmakar', 'Anirudh Jana', 'Shreya Mahato', 'Pratyush Bag',
      'Monisha Bera', 'Saptarshi Maity', 'Oindrila Khan', 'Sumanth Pramanik', 'Trisha Shaw',
      'Bikash Dolui', 'Madhurima Samanta', 'Arnab Hazra', 'Nandini Garai', 'Supratim Pal',
      'Ishita Kundu', 'Dipanjan Manna', 'Koyel Chakraborty', 'Ritam Majumdar', 'Sraboni Patra',
      'Joydeep Santra', 'Sweta Adhikari', 'Abhishek Dey', 'Tania Laha', 'Mainak Barman'
    ];
    const marbleParts = marbleNames.map((nm, idx) => ({
      id: `part_m${idx + 1}`,
      festivalId: 'fest_2026',
      bibNumber: `UP-${2001 + idx}`,
      name: nm,
      ageCategory: 'Open Category (14–60 Years)',
      age: 16 + (idx % 20),
      gender: idx % 2 === 0 ? 'male' : 'female',
      phone: '',
      village: idx % 2 === 0 ? 'Sonarpur' : 'Rajpur'
    }));
    const marbleRegs = marbleParts.map((pt, idx) => ({
      id: `reg_m${idx + 1}`,
      regNumber: `REG-2026-${1201 + idx}`,
      festivalId: 'fest_2026',
      participantId: pt.id,
      competitionId: 'comp_marble',
      categoryId: 'cat_marble_open',
      operatorId: idx % 2 === 0 ? 'op_1' : 'op_2',
      registeredAt: `2026-03-14T10:${String(idx % 60).padStart(2, '0')}:00`,
      feeSnapshot: 0,
      paymentStatus: 'not_required'
    }));

    return {
      activeFestivalId: 'fest_2026',
      currentUser: {
        id: 'prof_controller_1',
        name: 'Arindam Chatterjee',
        email: 'arindam@utsavpass.org',
        role: 'Main Controller',
        initials: 'AC'
      },
      festivals: [
        {
          id: 'fest_2026',
          code: 'FEST-2026',
          name: 'Basantotsav Annual Sports & Meet 2026',
          shortName: 'Basantotsav 2026',
          year: '2026',
          referenceDate: '2026-03-15',
          venue: 'Vivekananda Krirangan, Sonarpur',
          status: 'active',
          maxCompetitionsPerParticipant: 3,
          allowRegistration: true,
          defaultHeatCapacity: 6,
          advancementRule: 'top_3',
          upiId: 'basantotsav.sports@okaxis',
          upiPayeeName: 'Basantotsav Sports Committee',
          donationUpiId: 'basantotsav.donation@okicici',
          donationPayeeName: 'Basantotsav Prize & Welfare Fund',
          donationTitle: 'Support Club & Prize Distribution',
          publicSlug: 'basantotsav-2026',
          publicTokenRevoked: false,
          publicTokenExpiresAt: '2027-04-30',
          lastLiveUpdate: '2026-03-15T11:42:00'
        },
        {
          id: 'fest_2025',
          code: 'FEST-2025',
          name: 'Sharadotsav Community Games 2025',
          shortName: 'Sharadotsav 2025',
          year: '2025',
          referenceDate: '2025-10-12',
          venue: 'Netaji Subhas Maidan, Baruipur',
          status: 'completed',
          maxCompetitionsPerParticipant: 3,
          allowRegistration: false,
          defaultHeatCapacity: 8,
          advancementRule: 'top_3',
          upiId: 'sharadotsav.club@okicici',
          upiPayeeName: 'Sharadotsav Club Trust',
          publicSlug: 'sharadotsav-2025',
          publicTokenRevoked: false,
          publicTokenExpiresAt: '2026-12-31',
          lastLiveUpdate: '2025-10-12T17:30:00'
        }
      ],
      competitions: [

        {
          id: 'comp_100m',
          festivalId: 'fest_2026',
          code: 'COMP-100M',
          name: '100 Meter Sprint',
          group: 'Track & Field',
          status: 'active',
          isPaid: false,
          feeAmount: 0,
          capacity: 60,
          minAge: 8,
          maxAge: 25,
          genderRule: 'all',
          resultUnit: 'time_seconds',
          rankingOrder: 'asc',
          openDate: '2026-02-15',
          closeDate: '2026-03-14',
          scheduleTime: '09:00 AM',
          venueSpot: 'Main 8-Lane Track',
          description: 'Standard 100m sprint organized in age & gender divisions with timed heats.'
        },
        {
          id: 'comp_longjump',
          festivalId: 'fest_2026',
          code: 'COMP-LJ',
          name: 'Long Jump',
          group: 'Track & Field',
          status: 'active',
          isPaid: false,
          feeAmount: 0,
          capacity: 40,
          minAge: 9,
          maxAge: 25,
          genderRule: 'all',
          resultUnit: 'distance_meters',
          rankingOrder: 'desc',
          openDate: '2026-02-15',
          closeDate: '2026-03-14',
          scheduleTime: '10:30 AM',
          venueSpot: 'Sand Pit A',
          description: 'Best of three jumps measured in meters.'
        },
        {
          id: 'comp_hari',
          festivalId: 'fest_2026',
          code: 'COMP-HB',
          name: 'Hari Bhanga (হাঁড়ি ভাঙা)',
          group: 'Traditional',
          status: 'active',
          isPaid: true,
          feeAmount: 50,
          capacity: 80,
          minAge: 14,
          maxAge: 60,
          genderRule: 'all',
          resultUnit: 'yes_no',
          rankingOrder: 'desc',
          openDate: '2026-02-15',
          closeDate: '2026-03-15',
          scheduleTime: '03:30 PM',
          venueSpot: 'Central Lawn',
          description: 'Flagship blindfolded earthen pot breaking challenge with ₹50 entry fee.'
        },
        {
          id: 'comp_drawing',
          festivalId: 'fest_2026',
          code: 'COMP-DRW',
          name: 'Sit & Draw Art Contest',
          group: 'Cultural',
          status: 'active',
          isPaid: false,
          feeAmount: 0,
          capacity: 50,
          minAge: 5,
          maxAge: 16,
          genderRule: 'all',
          resultUnit: 'points_marks',
          rankingOrder: 'desc',
          openDate: '2026-02-20',
          closeDate: '2026-03-14',
          scheduleTime: '11:00 AM',
          venueSpot: 'Pavilion Hall',
          description: 'Judged out of 100 points across creativity, composition, and neatness.'
        },
        {
          id: 'comp_cricket',
          festivalId: 'fest_2026',
          code: 'COMP-SC',
          name: 'Single-Wicket Knockout',
          group: 'Fun & Sports',
          status: 'active',
          isPaid: true,
          feeAmount: 100,
          capacity: 32,
          minAge: 13,
          maxAge: 35,
          genderRule: 'male',
          resultUnit: 'points_marks',
          rankingOrder: 'desc',
          openDate: '2026-02-20',
          closeDate: '2026-03-14',
          scheduleTime: '02:00 PM',
          venueSpot: 'Turf Pitch 2',
          description: 'Fast-paced 2-over single wicket knockout tournament.'
        },
        {
          id: 'comp_musical',
          festivalId: 'fest_2026',
          code: 'COMP-MC',
          name: 'Musical Chair',
          group: 'Fun & Sports',
          status: 'upcoming',
          isPaid: false,
          feeAmount: 0,
          capacity: 45,
          minAge: 8,
          maxAge: 45,
          genderRule: 'female',
          resultUnit: 'manual_rank',
          rankingOrder: 'asc',
          openDate: '2026-02-25',
          closeDate: '2026-03-15',
          scheduleTime: '04:30 PM',
          venueSpot: 'East Stage Lawn',
          description: 'Classic musical chair elimination rounds.'
        },
        {
          id: 'comp_marble',
          festivalId: 'fest_2026',
          code: 'COMP-MARBLE',
          name: 'Marble Picking (মার্বেল তোলা)',
          group: 'Fun & Sports',
          status: 'active',
          isPaid: false,
          feeAmount: 0,
          capacity: 60,
          minAge: 5,
          maxAge: 65,
          genderRule: 'all',
          resultUnit: 'count',
          rankingOrder: 'desc',
          openDate: '2026-02-20',
          closeDate: '2026-03-15',
          scheduleTime: '01:00 PM',
          venueSpot: 'Central Lawn',
          description: 'Count-based marble picking event with 40 demo players.'
        },

        {
          id: 'comp_2025_200m',
          festivalId: 'fest_2025',
          code: 'COMP-200M-25',
          name: '200 Meter Dash',
          group: 'Track & Field',
          status: 'completed',
          isPaid: false,
          feeAmount: 0,
          capacity: 40,
          minAge: 10,
          maxAge: 25,
          genderRule: 'all',
          resultUnit: 'time_seconds',
          rankingOrder: 'asc',
          openDate: '2025-09-15',
          closeDate: '2025-10-10',
          scheduleTime: '10:00 AM',
          venueSpot: 'Main Track',
          description: '200m track sprint.'
        },
        {
          id: 'comp_2025_hari',
          festivalId: 'fest_2025',
          code: 'COMP-HB-25',
          name: 'Hari Bhanga Classic',
          group: 'Traditional',
          status: 'completed',
          isPaid: true,
          feeAmount: 40,
          capacity: 50,
          minAge: 14,
          maxAge: 60,
          genderRule: 'all',
          resultUnit: 'yes_no',
          rankingOrder: 'desc',
          openDate: '2025-09-15',
          closeDate: '2025-10-11',
          scheduleTime: '04:00 PM',
          venueSpot: 'Center Ground',
          description: '2025 traditional pot breaking contest.'
        }
      ],
      categories: [

        { id: 'cat_100_b9_12', festivalId: 'fest_2026', competitionId: 'comp_100m', name: 'Boys 9–12 Years', minAge: 9, maxAge: 12, gender: 'male', capacity: 24 },
        { id: 'cat_100_g9_12', festivalId: 'fest_2026', competitionId: 'comp_100m', name: 'Girls 9–12 Years', minAge: 9, maxAge: 12, gender: 'female', capacity: 20 },
        { id: 'cat_100_b13_16', festivalId: 'fest_2026', competitionId: 'comp_100m', name: 'Boys 13–16 Years', minAge: 13, maxAge: 16, gender: 'male', capacity: 24 },
        { id: 'cat_100_g13_16', festivalId: 'fest_2026', competitionId: 'comp_100m', name: 'Girls 13–16 Years', minAge: 13, maxAge: 16, gender: 'female', capacity: 20 },

        { id: 'cat_lj_b13_18', festivalId: 'fest_2026', competitionId: 'comp_longjump', name: 'Boys 13–18 Years', minAge: 13, maxAge: 18, gender: 'male', capacity: 20 },
        { id: 'cat_lj_g13_18', festivalId: 'fest_2026', competitionId: 'comp_longjump', name: 'Girls 13–18 Years', minAge: 13, maxAge: 18, gender: 'female', capacity: 20 },

        { id: 'cat_hari_open', festivalId: 'fest_2026', competitionId: 'comp_hari', name: 'Open All (14–60 Years)', minAge: 14, maxAge: 60, gender: 'all', capacity: 80 },

        { id: 'cat_drw_jr', festivalId: 'fest_2026', competitionId: 'comp_drawing', name: 'Sub-Junior (5–10 Years)', minAge: 5, maxAge: 10, gender: 'all', capacity: 25 },
        { id: 'cat_drw_sr', festivalId: 'fest_2026', competitionId: 'comp_drawing', name: 'Junior (11–16 Years)', minAge: 11, maxAge: 16, gender: 'all', capacity: 25 },

        { id: 'cat_crk_open', festivalId: 'fest_2026', competitionId: 'comp_cricket', name: 'Men Open (13–35 Years)', minAge: 13, maxAge: 35, gender: 'male', capacity: 32 },

        { id: 'cat_mc_women', festivalId: 'fest_2026', competitionId: 'comp_musical', name: 'Women & Girls (8–45 Years)', minAge: 8, maxAge: 45, gender: 'female', capacity: 45 },
        { id: 'cat_marble_open', festivalId: 'fest_2026', competitionId: 'comp_marble', name: 'Open All (5–65 Years)', minAge: 5, maxAge: 65, gender: 'all', capacity: 60 },

        { id: 'cat_25_200_open', festivalId: 'fest_2025', competitionId: 'comp_2025_200m', name: 'Youth Open (12–22 Years)', minAge: 12, maxAge: 22, gender: 'all', capacity: 40 },
        { id: 'cat_25_hari_open', festivalId: 'fest_2025', competitionId: 'comp_2025_hari', name: 'Open Adults (14–60 Years)', minAge: 14, maxAge: 60, gender: 'all', capacity: 50 }
      ],
      operators: [
        {
          id: 'op_1',
          festivalId: 'fest_2026',
          name: 'Rohit Sen',
          deskCode: 'DESK-01',
          phone: '+91 98301 44210',
          tokenCode: 'OP26-8F4K2A',
          tokenStatus: 'active',
          expiresAt: '2027-03-20',
          lastActive: '12 mins ago'
        },
        {
          id: 'op_2',
          festivalId: 'fest_2026',
          name: 'Ananya Mukherjee',
          deskCode: 'DESK-02',
          phone: '+91 98314 77890',
          tokenCode: 'OP26-3M9P7Q',
          tokenStatus: 'active',
          expiresAt: '2027-03-20',
          lastActive: '4 mins ago'
        },
        {
          id: 'op_3',
          festivalId: 'fest_2026',
          name: 'Subhajit Mondal',
          deskCode: 'DESK-03',
          phone: '+91 97482 11904',
          tokenCode: 'OP26-REV91X',
          tokenStatus: 'revoked',
          expiresAt: '2026-03-16',
          lastActive: 'Yesterday'
        },
        {
          id: 'op_4',
          festivalId: 'fest_2025',
          name: 'Bikramjit Roy',
          deskCode: 'DESK-25A',
          phone: '+91 98300 22311',
          tokenCode: 'OP25-OLD01K',
          tokenStatus: 'expired',
          expiresAt: '2025-10-15',
          lastActive: 'Oct 12, 2025'
        }
      ],
      participants: [
        { id: 'part_1', festivalId: 'fest_2026', bibNumber: 'UP-1001', name: 'Aarav Das', ageCategory: '9–12 Years (Under 12)', age: 10, gender: 'male', phone: '+91 98302 11201', village: 'Sonarpur North' },
        { id: 'part_2', festivalId: 'fest_2026', bibNumber: 'UP-1002', name: 'Rohan Mondal', ageCategory: '9–12 Years (Under 12)', age: 11, gender: 'male', phone: '+91 98302 11202', village: 'Rajpur' },
        { id: 'part_3', festivalId: 'fest_2026', bibNumber: 'UP-1003', name: 'Sayan Ghosh', ageCategory: '9–12 Years (Under 12)', age: 12, gender: 'male', phone: '+91 98302 11203', village: 'Harinavi' },
        { id: 'part_4', festivalId: 'fest_2026', bibNumber: 'UP-1004', name: 'Ishaan Roy', ageCategory: '9–12 Years (Under 12)', age: 10, gender: 'male', phone: '', village: 'Sonarpur South' },
        { id: 'part_5', festivalId: 'fest_2026', bibNumber: 'UP-1005', name: 'Kabir Halder', ageCategory: '9–12 Years (Under 12)', age: 12, gender: 'male', phone: '+91 98302 11205', village: 'Kamalgazi' },
        { id: 'part_6', festivalId: 'fest_2026', bibNumber: 'UP-1006', name: 'Devansh Paul', ageCategory: '9–12 Years (Under 12)', age: 10, gender: 'male', phone: '', village: 'Narendrapur' },
        { id: 'part_7', festivalId: 'fest_2026', bibNumber: 'UP-1007', name: 'Titas Sarkar', ageCategory: '9–12 Years (Under 12)', age: 11, gender: 'male', phone: '+91 98302 11207', village: 'Subhashgram' },
        { id: 'part_8', festivalId: 'fest_2026', bibNumber: 'UP-1008', name: 'Arjun Biswas', ageCategory: '9–12 Years (Under 12)', age: 10, gender: 'male', phone: '+91 98302 11208', village: 'Kodalia' },
        { id: 'part_9', festivalId: 'fest_2026', bibNumber: 'UP-1009', name: 'Diya Banerjee', ageCategory: '9–12 Years (Under 12)', age: 11, gender: 'female', phone: '+91 98302 11209', village: 'Sonarpur North' },
        { id: 'part_10', festivalId: 'fest_2026', bibNumber: 'UP-1010', name: 'Anushka Dutta', ageCategory: '13–16 Years (Under 16)', age: 14, gender: 'female', phone: '+91 98302 11210', village: 'Rajpur' },
        { id: 'part_11', festivalId: 'fest_2026', bibNumber: 'UP-1011', name: 'Sourav Naskar', ageCategory: '13–18 Years (Under 18)', age: 15, gender: 'male', phone: '+91 98302 11211', village: 'Harinavi' },
        { id: 'part_12', festivalId: 'fest_2026', bibNumber: 'UP-1012', name: 'Riya Karmakar', ageCategory: '13–18 Years (Under 18)', age: 15, gender: 'female', phone: '', village: 'Kamalgazi' },
        { id: 'part_13', festivalId: 'fest_2026', bibNumber: 'UP-1013', name: 'Bimalendu Jana', ageCategory: 'Open Category (14–60 Years)', age: 28, gender: 'male', phone: '+91 98302 11213', village: 'Kodalia' },
        { id: 'part_14', festivalId: 'fest_2026', bibNumber: 'UP-1014', name: 'Pritam Saha', ageCategory: 'Open Category (14–60 Years)', age: 22, gender: 'male', phone: '+91 98302 11214', village: 'Narendrapur' },
        { id: 'part_15', festivalId: 'fest_2026', bibNumber: 'UP-1015', name: 'Moumita Sen', ageCategory: 'Open Category (14–60 Years)', age: 19, gender: 'female', phone: '+91 98302 11215', village: 'Sonarpur' },

        { id: 'part_25_1', festivalId: 'fest_2025', bibNumber: 'SH-201', name: 'Ritwik Bose', ageCategory: 'Youth Open (12–22 Years)', age: 17, gender: 'male', phone: '+91 98310 55401', village: 'Baruipur' },
        { id: 'part_25_2', festivalId: 'fest_2025', bibNumber: 'SH-202', name: 'Sneha Adhikary', ageCategory: 'Youth Open (12–22 Years)', age: 16, gender: 'female', phone: '+91 98310 55402', village: 'Baruipur' },
        { id: 'part_25_3', festivalId: 'fest_2025', bibNumber: 'SH-203', name: 'Kunal Sardar', ageCategory: 'Open Adults (14–60 Years)', age: 17, gender: 'male', phone: '+91 98310 55403', village: 'Champahati' },
        ...marbleParts
      ],
      registrations: [

        { id: 'reg_1', regNumber: 'REG-2026-0101', festivalId: 'fest_2026', participantId: 'part_1', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', operatorId: 'op_1', registeredAt: '2026-03-10T09:15:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_2', regNumber: 'REG-2026-0102', festivalId: 'fest_2026', participantId: 'part_2', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', operatorId: 'op_1', registeredAt: '2026-03-10T09:42:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_3', regNumber: 'REG-2026-0103', festivalId: 'fest_2026', participantId: 'part_3', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', operatorId: 'op_2', registeredAt: '2026-03-11T10:10:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_4', regNumber: 'REG-2026-0104', festivalId: 'fest_2026', participantId: 'part_4', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', operatorId: 'op_2', registeredAt: '2026-03-11T11:25:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_5', regNumber: 'REG-2026-0105', festivalId: 'fest_2026', participantId: 'part_5', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', operatorId: 'op_1', registeredAt: '2026-03-12T10:05:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_6', regNumber: 'REG-2026-0106', festivalId: 'fest_2026', participantId: 'part_6', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', operatorId: 'op_1', registeredAt: '2026-03-12T14:20:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_7', regNumber: 'REG-2026-0107', festivalId: 'fest_2026', participantId: 'part_7', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', operatorId: 'op_2', registeredAt: '2026-03-13T09:50:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_8', regNumber: 'REG-2026-0108', festivalId: 'fest_2026', participantId: 'part_8', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', operatorId: 'op_2', registeredAt: '2026-03-13T15:12:00', feeSnapshot: 0, paymentStatus: 'not_required' },

        { id: 'reg_9', regNumber: 'REG-2026-0109', festivalId: 'fest_2026', participantId: 'part_1', competitionId: 'comp_drawing', categoryId: 'cat_drw_jr', operatorId: 'op_1', registeredAt: '2026-03-10T09:16:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_10', regNumber: 'REG-2026-0110', festivalId: 'fest_2026', participantId: 'part_9', competitionId: 'comp_100m', categoryId: 'cat_100_g9_12', operatorId: 'op_2', registeredAt: '2026-03-13T16:00:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_11', regNumber: 'REG-2026-0111', festivalId: 'fest_2026', participantId: 'part_10', competitionId: 'comp_100m', categoryId: 'cat_100_g13_16', operatorId: 'op_1', registeredAt: '2026-03-14T10:05:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_12', regNumber: 'REG-2026-0112', festivalId: 'fest_2026', participantId: 'part_11', competitionId: 'comp_longjump', categoryId: 'cat_lj_b13_18', operatorId: 'op_1', registeredAt: '2026-03-14T11:30:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_13', regNumber: 'REG-2026-0113', festivalId: 'fest_2026', participantId: 'part_12', competitionId: 'comp_musical', categoryId: 'cat_mc_women', operatorId: 'op_2', registeredAt: '2026-03-14T12:15:00', feeSnapshot: 0, paymentStatus: 'not_required' },

        { id: 'reg_14', regNumber: 'REG-2026-0114', festivalId: 'fest_2026', participantId: 'part_13', competitionId: 'comp_hari', categoryId: 'cat_hari_open', operatorId: 'op_1', registeredAt: '2026-03-14T14:10:00', feeSnapshot: 50, paymentStatus: 'paid' },
        { id: 'reg_15', regNumber: 'REG-2026-0115', festivalId: 'fest_2026', participantId: 'part_14', competitionId: 'comp_hari', categoryId: 'cat_hari_open', operatorId: 'op_2', registeredAt: '2026-03-14T15:20:00', feeSnapshot: 50, paymentStatus: 'pending' },
        { id: 'reg_16', regNumber: 'REG-2026-0116', festivalId: 'fest_2026', participantId: 'part_15', competitionId: 'comp_hari', categoryId: 'cat_hari_open', operatorId: 'op_2', registeredAt: '2026-03-15T08:45:00', feeSnapshot: 50, paymentStatus: 'paid' },
        { id: 'reg_17', regNumber: 'REG-2026-0117', festivalId: 'fest_2026', participantId: 'part_14', competitionId: 'comp_cricket', categoryId: 'cat_crk_open', operatorId: 'op_1', registeredAt: '2026-03-15T09:10:00', feeSnapshot: 100, paymentStatus: 'paid' },
        { id: 'reg_18', regNumber: 'REG-2026-0118', festivalId: 'fest_2026', participantId: 'part_11', competitionId: 'comp_cricket', categoryId: 'cat_crk_open', operatorId: 'op_1', registeredAt: '2026-03-15T09:30:00', feeSnapshot: 100, paymentStatus: 'refunded' },

        { id: 'reg_25_1', regNumber: 'REG-2025-0011', festivalId: 'fest_2025', participantId: 'part_25_1', competitionId: 'comp_2025_200m', categoryId: 'cat_25_200_open', operatorId: 'op_4', registeredAt: '2025-10-10T10:00:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_25_2', regNumber: 'REG-2025-0012', festivalId: 'fest_2025', participantId: 'part_25_2', competitionId: 'comp_2025_200m', categoryId: 'cat_25_200_open', operatorId: 'op_4', registeredAt: '2025-10-10T10:20:00', feeSnapshot: 0, paymentStatus: 'not_required' },
        { id: 'reg_25_3', regNumber: 'REG-2025-0013', festivalId: 'fest_2025', participantId: 'part_25_3', competitionId: 'comp_2025_hari', categoryId: 'cat_25_hari_open', operatorId: 'op_4', registeredAt: '2025-10-11T11:00:00', feeSnapshot: 40, paymentStatus: 'paid' },
        ...marbleRegs
      ],
      phases: [
        { id: 'ph_100_b_1', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseNumber: 1, name: 'Phase 1 — Heats', status: 'completed', qualifiersCount: 3 },
        { id: 'ph_100_b_f', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseNumber: 2, name: 'Final Round', status: 'running', qualifiersCount: 3 },
        { id: 'ph_lj_b_f', festivalId: 'fest_2026', competitionId: 'comp_longjump', categoryId: 'cat_lj_b13_18', phaseNumber: 1, name: 'Final Round', status: 'scheduled', qualifiersCount: 3 },
        { id: 'ph_25_200_f', festivalId: 'fest_2025', competitionId: 'comp_2025_200m', categoryId: 'cat_25_200_open', phaseNumber: 1, name: 'Final Round', status: 'finalized', qualifiersCount: 3 }
      ],
      heats: [
        {
          id: 'heat_100_b_1',
          festivalId: 'fest_2026',
          competitionId: 'comp_100m',
          categoryId: 'cat_100_b9_12',
          phaseId: 'ph_100_b_1',
          heatNumber: 1,
          name: 'Heat 1',
          status: 'verified',
          capacity: 6,
          lanes: [
            { lane: 1, registrationId: 'reg_1', participantId: 'part_1' },
            { lane: 2, registrationId: 'reg_2', participantId: 'part_2' },
            { lane: 3, registrationId: 'reg_3', participantId: 'part_3' },
            { lane: 4, registrationId: 'reg_4', participantId: 'part_4' }
          ]
        },
        {
          id: 'heat_100_b_2',
          festivalId: 'fest_2026',
          competitionId: 'comp_100m',
          categoryId: 'cat_100_b9_12',
          phaseId: 'ph_100_b_1',
          heatNumber: 2,
          name: 'Heat 2',
          status: 'verified',
          capacity: 6,
          lanes: [
            { lane: 1, registrationId: 'reg_5', participantId: 'part_5' },
            { lane: 2, registrationId: 'reg_6', participantId: 'part_6' },
            { lane: 3, registrationId: 'reg_7', participantId: 'part_7' },
            { lane: 4, registrationId: 'reg_8', participantId: 'part_8' }
          ]
        },
        {
          id: 'heat_100_b_final',
          festivalId: 'fest_2026',
          competitionId: 'comp_100m',
          categoryId: 'cat_100_b9_12',
          phaseId: 'ph_100_b_f',
          heatNumber: 1,
          name: 'Final Heat',
          status: 'in_progress',
          capacity: 6,
          lanes: [
            { lane: 1, registrationId: 'reg_1', participantId: 'part_1' },
            { lane: 2, registrationId: 'reg_2', participantId: 'part_2' },
            { lane: 3, registrationId: 'reg_3', participantId: 'part_3' },
            { lane: 4, registrationId: 'reg_5', participantId: 'part_5' },
            { lane: 5, registrationId: 'reg_6', participantId: 'part_6' },
            { lane: 6, registrationId: 'reg_7', participantId: 'part_7' }
          ]
        },
        {
          id: 'heat_25_200_final',
          festivalId: 'fest_2025',
          competitionId: 'comp_2025_200m',
          categoryId: 'cat_25_200_open',
          phaseId: 'ph_25_200_f',
          heatNumber: 1,
          name: 'Final Heat',
          status: 'verified',
          capacity: 8,
          lanes: [
            { lane: 1, registrationId: 'reg_25_1', participantId: 'part_25_1' },
            { lane: 2, registrationId: 'reg_25_2', participantId: 'part_25_2' }
          ]
        }
      ],
      results: [

        { id: 'res_1', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_1', heatId: 'heat_100_b_1', participantId: 'part_1', lane: 1, rawValue: '13.42', numericValue: 13.42, status: 'completed', rank: 1, isTied: true, workflowState: 'published', updatedAt: '2026-03-15T10:15:00' },
        { id: 'res_2', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_1', heatId: 'heat_100_b_1', participantId: 'part_2', lane: 2, rawValue: '13.42', numericValue: 13.42, status: 'completed', rank: 1, isTied: true, workflowState: 'published', updatedAt: '2026-03-15T10:15:00' },
        { id: 'res_3', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_1', heatId: 'heat_100_b_1', participantId: 'part_3', lane: 3, rawValue: '13.95', numericValue: 13.95, status: 'completed', rank: 3, isTied: false, workflowState: 'published', updatedAt: '2026-03-15T10:15:00' },
        { id: 'res_4', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_1', heatId: 'heat_100_b_1', participantId: 'part_4', lane: 4, rawValue: '14.38', numericValue: 14.38, status: 'completed', rank: 4, isTied: false, workflowState: 'published', updatedAt: '2026-03-15T10:15:00' },

        { id: 'res_5', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_1', heatId: 'heat_100_b_2', participantId: 'part_5', lane: 1, rawValue: '13.20', numericValue: 13.20, status: 'completed', rank: 1, isTied: false, workflowState: 'published', updatedAt: '2026-03-15T10:32:00' },
        { id: 'res_6', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_1', heatId: 'heat_100_b_2', participantId: 'part_6', lane: 2, rawValue: '13.68', numericValue: 13.68, status: 'completed', rank: 2, isTied: false, workflowState: 'published', updatedAt: '2026-03-15T10:32:00' },
        { id: 'res_7', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_1', heatId: 'heat_100_b_2', participantId: 'part_7', lane: 3, rawValue: '14.02', numericValue: 14.02, status: 'completed', rank: 3, isTied: false, workflowState: 'published', updatedAt: '2026-03-15T10:32:00' },
        { id: 'res_8', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_1', heatId: 'heat_100_b_2', participantId: 'part_8', lane: 4, rawValue: '', numericValue: null, status: 'dns', rank: null, isTied: false, workflowState: 'published', updatedAt: '2026-03-15T10:32:00' },

        { id: 'res_9', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_f', heatId: 'heat_100_b_final', participantId: 'part_1', lane: 1, rawValue: '13.18', numericValue: 13.18, status: 'completed', rank: 2, isTied: false, workflowState: 'draft', updatedAt: '2026-03-15T11:40:00' },
        { id: 'res_10', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_f', heatId: 'heat_100_b_final', participantId: 'part_5', lane: 4, rawValue: '13.05', numericValue: 13.05, status: 'completed', rank: 1, isTied: false, workflowState: 'draft', updatedAt: '2026-03-15T11:40:00' },
        { id: 'res_11', festivalId: 'fest_2026', competitionId: 'comp_100m', categoryId: 'cat_100_b9_12', phaseId: 'ph_100_b_f', heatId: 'heat_100_b_final', participantId: 'part_2', lane: 2, rawValue: '13.34', numericValue: 13.34, status: 'completed', rank: 3, isTied: false, workflowState: 'draft', updatedAt: '2026-03-15T11:40:00' },

        { id: 'res_25_1', festivalId: 'fest_2025', competitionId: 'comp_2025_200m', categoryId: 'cat_25_200_open', phaseId: 'ph_25_200_f', heatId: 'heat_25_200_final', participantId: 'part_25_1', lane: 1, rawValue: '25.80', numericValue: 25.80, status: 'completed', rank: 1, isTied: false, workflowState: 'published', updatedAt: '2025-10-12T15:00:00' },
        { id: 'res_25_2', festivalId: 'fest_2025', competitionId: 'comp_2025_200m', categoryId: 'cat_25_200_open', phaseId: 'ph_25_200_f', heatId: 'heat_25_200_final', participantId: 'part_25_2', lane: 2, rawValue: '26.45', numericValue: 26.45, status: 'completed', rank: 2, isTied: false, workflowState: 'published', updatedAt: '2025-10-12T15:00:00' }
      ],
      resultHistory: [
        {
          id: 'rh_1',
          festivalId: 'fest_2026',
          resultId: 'res_2',
          participantName: 'Rohan Mondal',
          competitionName: '100 Meter Sprint',
          oldValue: '13.48',
          newValue: '13.42',
          oldRank: 2,
          newRank: 1,
          reason: 'Photo-finish stopwatch review confirmed dead-heat tie',
          actor: 'Arindam Chatterjee',
          timestamp: '2026-03-15T10:18:00'
        }
      ],
      payments: [
        {
          id: 'pay_1',
          festivalId: 'fest_2026',
          registrationId: 'reg_14',
          regNumber: 'REG-2026-0114',
          participantId: 'part_13',
          competitionId: 'comp_hari',
          amount: 50,
          method: 'upi',
          status: 'paid',
          transactionRef: 'UTR607419284512',
          collectedBy: 'Rohit Sen (DESK-01)',
          collectedAt: '2026-03-14T14:10:00',
          notes: 'UPI receipt confirmed at desk upon registration.'
        },
        {
          id: 'pay_2',
          festivalId: 'fest_2026',
          registrationId: 'reg_15',
          regNumber: 'REG-2026-0115',
          participantId: 'part_14',
          competitionId: 'comp_hari',
          amount: 50,
          method: 'other',
          status: 'pending',
          transactionRef: 'PENDING-DESK02',
          collectedBy: null,
          collectedAt: null,
          createdAt: '2026-03-14T15:20:00',
          notes: 'Fee not yet collected at registration.'
        },
        {
          id: 'pay_3',
          festivalId: 'fest_2026',
          registrationId: 'reg_16',
          regNumber: 'REG-2026-0116',
          participantId: 'part_15',
          competitionId: 'comp_hari',
          amount: 50,
          method: 'cash',
          status: 'paid',
          transactionRef: 'CASH-DESK02-018',
          collectedBy: 'Ananya Mukherjee (DESK-02)',
          collectedAt: '2026-03-15T08:45:00',
          notes: 'Cash collected at Desk 02.'
        },
        {
          id: 'pay_4',
          festivalId: 'fest_2026',
          registrationId: 'reg_17',
          regNumber: 'REG-2026-0117',
          participantId: 'part_14',
          competitionId: 'comp_cricket',
          amount: 100,
          method: 'bank_transfer',
          status: 'paid',
          transactionRef: 'NEFT607500129984',
          collectedBy: 'Rohit Sen (DESK-01)',
          collectedAt: '2026-03-15T09:10:00',
          notes: 'Bank transfer receipt confirmed by Desk 01.'
        },
        {
          id: 'pay_5',
          festivalId: 'fest_2026',
          registrationId: 'reg_18',
          regNumber: 'REG-2026-0118',
          participantId: 'part_11',
          competitionId: 'comp_cricket',
          amount: 100,
          method: 'other',
          status: 'refunded',
          transactionRef: 'REFUND-CRK-04',
          collectedBy: 'Rohit Sen (DESK-01)',
          collectedAt: '2026-03-15T09:30:00',
          refundedBy: 'Arindam Chatterjee',
          refundedAt: '2026-03-15T10:05:00',
          notes: 'Participant withdrew before draw; refunded by Controller.'
        },
        {
          id: 'pay_25_1',
          festivalId: 'fest_2025',
          registrationId: 'reg_25_3',
          regNumber: 'REG-2025-0013',
          participantId: 'part_25_3',
          competitionId: 'comp_2025_hari',
          amount: 40,
          method: 'cash',
          status: 'paid',
          transactionRef: 'CASH-25-019',
          collectedBy: 'Bikramjit Roy (DESK-25A)',
          collectedAt: '2025-10-11T11:00:00',
          notes: 'Settled at desk.'
        }
      ],
      notifications: [
        { id: 'n_1', title: '1 Pending Fee Collection', desc: 'REG-2026-0115 (Hari Bhanga ₹50) marked pending.', time: '8m ago', unread: true, target: 'payments' },
        { id: 'n_2', title: '100m Boys 9–12 Final Ready', desc: '3 draft results entered and ready for finalization.', time: '22m ago', unread: true, target: 'results' },
        { id: 'n_3', title: 'Payment Collected: ₹100 Bank Transfer', desc: 'Desk 01 (Rohit Sen) confirmed REG-2026-0117 as Paid.', time: '1h ago', unread: false, target: 'payments' }
      ],
      activitySeries: {
        fest_2026: [
          { label: 'Mar 10', count: 14 },
          { label: 'Mar 11', count: 22 },
          { label: 'Mar 12', count: 31 },
          { label: 'Mar 13', count: 28 },
          { label: 'Mar 14', count: 42 },
          { label: 'Mar 15', count: 19 }
        ],
        fest_2025: [
          { label: 'Oct 07', count: 12 },
          { label: 'Oct 08', count: 18 },
          { label: 'Oct 09', count: 25 },
          { label: 'Oct 10', count: 36 },
          { label: 'Oct 11', count: 29 },
          { label: 'Oct 12', count: 11 }
        ]
      }
    };
  }

  return { createInitialState };
})();
