/* Sample data used ONLY in demo mode (when Supabase is not configured). Safe to delete once you are live. */
const DEMO = {
  players: [
    { id: "p1", name: "Karthik R", jersey: 7, role: "Batter", bat_hand: "Right", bowl_arm: "None", bowl_style: "", is_captain: true, bio: "Captain. Opens the innings and sets the tone." },
    { id: "p2", name: "Vignesh S", jersey: 18, role: "All-rounder", bat_hand: "Left", bowl_arm: "Left", bowl_style: "Orthodox spin", is_vc: true, bio: "Vice captain. Handy with bat and ball." },
    { id: "p3", name: "Surya M", jersey: 45, role: "Batter", bat_hand: "Right", bowl_arm: "None", bowl_style: "", bio: "Anchors the middle order." },
    { id: "p4", name: "Dinesh P", jersey: 12, role: "Batter", bat_hand: "Right", bowl_arm: "Right", bowl_style: "Medium", bio: "Finisher. Loves the last five overs." },
    { id: "p5", name: "Arun V", jersey: 33, role: "All-rounder", bat_hand: "Right", bowl_arm: "Right", bowl_style: "Off spin", bio: "Quick runs and tight overs." },
    { id: "p6", name: "Manoj K", jersey: 99, role: "Bowler", bat_hand: "Right", bowl_arm: "Right", bowl_style: "Fast", bio: "Strike bowler with the new ball." },
    { id: "p7", name: "Ravi T", jersey: 3, role: "Bowler", bat_hand: "Right", bowl_arm: "Right", bowl_style: "Fast-medium", bio: "Swing bowler who hits the right length." },
    { id: "p8", name: "Sathish B", jersey: 21, role: "Bowler", bat_hand: "Left", bowl_arm: "Left", bowl_style: "Medium", bio: "Reliable through the middle overs." },
    { id: "p9", name: "Naveen J", jersey: 8, role: "Bowler", bat_hand: "Right", bowl_arm: "Right", bowl_style: "Leg spin", bio: "Leg spinner who wins games." },
    { id: "p10", name: "Prakash D", jersey: 1, role: "Wicketkeeper", bat_hand: "Right", bowl_arm: "None", bowl_style: "", bio: "Gloves man behind the stumps." },
    { id: "p11", name: "Gokul A", jersey: 27, role: "Batter", bat_hand: "Right", bowl_arm: "None", bowl_style: "", bio: "Power hitter at number seven." },
    { id: "p12", name: "Hari N", jersey: 55, role: "All-rounder", bat_hand: "Right", bowl_arm: "Right", bowl_style: "Medium", bio: "Young talent, always hungry." }
  ],
  matches: [
    { id: "m4", date: "2026-11-15", opp: "Thunder XI", venue: "Local Ground", overs: 20, batFirst: true, extras: 8, ourOvers: "20.0", oppScore: { runs: 140, wkts: 8, overs: "20.0" },
      bat: [["p1", 52, 34, 6, 2, true], ["p2", 31, 22, 3, 1, true], ["p3", 12, 10, 1, 0, true], ["p4", 44, 25, 2, 4, false], ["p5", 18, 9, 1, 1, false]],
      bowl: [["p6", 4, 24, 3], ["p7", 4, 28, 2], ["p8", 4, 31, 1], ["p9", 4, 26, 1], ["p2", 3, 20, 1], ["p4", 1, 11, 0]] },
    { id: "m3", date: "2026-11-08", opp: "Royal Strikers", venue: "Local Ground", overs: 20, batFirst: false, extras: 6, ourOvers: "18.2", oppScore: { runs: 158, wkts: 7, overs: "20.0" },
      bat: [["p1", 28, 20, 3, 1, true], ["p2", 61, 41, 7, 2, true], ["p3", 24, 18, 2, 1, true], ["p4", 33, 19, 2, 2, false], ["p10", 8, 5, 1, 0, false]],
      bowl: [["p6", 4, 30, 2], ["p7", 4, 35, 1], ["p8", 4, 33, 2], ["p9", 4, 29, 1], ["p5", 3, 18, 1], ["p2", 1, 13, 0]] },
    { id: "m2", date: "2026-11-01", opp: "City Cubs", venue: "Local Ground", overs: 20, batFirst: true, extras: 7, ourOvers: "20.0", oppScore: { runs: 136, wkts: 4, overs: "18.4" },
      bat: [["p1", 9, 8, 1, 0, true], ["p2", 22, 18, 2, 0, true], ["p3", 35, 30, 3, 1, true], ["p4", 17, 14, 1, 0, true], ["p5", 4, 6, 0, 0, true], ["p10", 15, 11, 1, 1, true], ["p11", 20, 13, 2, 1, false], ["p12", 6, 4, 0, 0, false]],
      bowl: [["p6", 4, 27, 1], ["p7", 4, 31, 1], ["p8", 3.4, 33, 1], ["p9", 4, 29, 1], ["p5", 3, 16, 0]] },
    { id: "m1", date: "2026-10-25", opp: "Blue Jays", venue: "Local Ground", overs: 20, batFirst: true, extras: 5, ourOvers: "20.0", oppScore: { runs: 121, wkts: 10, overs: "17.1" },
      bat: [["p1", 74, 46, 9, 3, false], ["p2", 15, 12, 1, 0, true], ["p3", 40, 27, 4, 1, true], ["p4", 19, 10, 1, 1, false]],
      bowl: [["p6", 4, 18, 3], ["p7", 4, 26, 2], ["p8", 3.1, 22, 2], ["p9", 3, 25, 1], ["p5", 3, 30, 2]] }
  ],
  nets: [
    { id: "n1", day: "2026-12-06", start_time: "06:00", end_time: "07:30", place: "Local Ground nets", focus: "Batting against pace", notes: "Bring your own pads. Bowlers warm up at 5:45." },
    { id: "n2", day: "2026-12-08", start_time: "06:00", end_time: "07:30", place: "Local Ground nets", focus: "Spin and fielding drills", notes: "" }
  ],
  videos: []
};
