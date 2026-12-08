"""Regenerate the original GradeLens evaluation fixtures with ReportLab."""

import csv
import json
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

ROOT = Path(__file__).resolve().parent

# Each criterion has a question, three awardable descriptions, and sample work
# at each point value. The two zero-point options model omission and a wrong answer.
ASSIGNMENTS = {
    "01-numerical-reasoning": ("Library room energy", [
        ("Q1", "A study room has four 15 W lamps. All four run for 3 hours. How much energy is used in kWh? Show the conversion.",
         "Finds total power of 60 W without completing the energy calculation.",
         "Uses the correct watt-hour method but makes a minor numerical or conversion error.",
         "Computes 0.18 kWh from 60 W x 3 h = 180 Wh, or multiplies 0.06 kW by 3 h.",
         {0: ["Left blank.", "The lamps use 15 kWh."],
          2: ["Power is 4 x 15 W = 60 W.", "All four lamps draw 60 watts. I did not finish."],
          4: ["4 x 15 x 3 = 180 Wh = 0.018 kWh.", "Total power is 0.06 kW; 0.06 x 3 = 0.16 kWh."],
          5: ["4 x 15 = 60 W, then 60 x 3 = 180 Wh. Divide by 1000: 0.18 kWh.",
              "Each lamp uses 0.015 kW x 3 h = 0.045 kWh; four use 0.18 kWh.",
              "Combined draw is 0.06 kW. In three hours that is 0.18 kWh."]}),
        ("Q2", "A different room uses 0.24 kWh. At $0.15 per kWh, what is the cost in cents? Show your work.",
         "Identifies multiplication by the rate but does not carry it out.",
         "Computes $0.036 but gives an incorrect or missing conversion to cents.",
         "Computes 3.6 cents by multiplying 0.24 kWh by 15 cents per kWh, or by converting $0.036.",
         {0: ["Left blank.", "It costs 24 cents since the reading is 0.24."],
          2: ["I would multiply the energy used by the price per kWh.", "Set up 0.24 x $0.15."],
          4: ["0.24 x 0.15 = $0.036, or 36 cents.", "0.24 x 0.15 = $0.036."],
          5: ["0.24 x $0.15 = $0.036; multiplying by 100 gives 3.6 cents.",
              "At 15 cents per kWh, 0.24 x 15 = 3.6 cents.",
              "A quarter kWh would cost 3.75 cents. Subtract 0.01 x 15 = 0.15 cents, leaving 3.6 cents."]}),
    ]),
    "02-conceptual-answers": ("Library catalog indexes", [
        ("Q1", "Explain how an index on author_id helps find a given author's books. Name a cost when inserting a book.",
         "States that the index helps the lookup without explaining why or naming a cost.",
         "Explains the lookup mechanism but omits the insert cost.",
         "Explains how the index locates matching rows without scanning every book and that inserts must update the index.",
         {0: ["Left blank.", "An index deletes books without an author."],
          2: ["The index makes finding that author's books faster.", "Searching by author_id gets quicker."],
          4: ["The index points to matching rows, avoiding a scan.", "The index can find matching keys then follow pointers to their books."],
          5: ["Find author_id in the index and follow its row pointers. Inserting also adds an index entry.",
              "A key lookup narrows the candidates instead of reading the catalog. Writes must maintain the index.",
              "The index locates just that author's records. Each new book has to be entered in both the table and index."]}),
        ("Q2", "For a genre lookup, is an author_id index alone useful? Propose a better index and explain why.",
         "Correctly says the author index alone is unsuitable.",
         "Proposes indexing genre without explaining why the author index is unsuitable.",
         "Explains that author ordering does not locate genre matches and proposes indexing genre.",
         {0: ["Left blank.", "Yes; indexes automatically cover all columns."],
          2: ["The author index will not help much here.", "An author_id index is the wrong index."],
          4: ["Add an index on genre for the genre query.", "Use a genre index instead."],
          5: ["Author ordering does not group same-genre rows. Index genre so the query can locate matching entries.",
              "A genre filter has no author key to seek. Index genre, which is the filter column.",
              "Books of one genre are spread across the author keys. A genre index provides a key to look up directly."]}),
    ]),
    "03-multistep-problem-solving": ("Workshop inventory", [
        ("Q1", "A workshop has 40 kits. It receives 12 more, then hands out 17. What stock remains? Show the sequence.",
         "Correctly computes the intermediate stock after delivery.",
         "Sets up both movements correctly but makes a minor arithmetic error.",
         "Shows the delivery and handout in the calculation and obtains 35 kits.",
         {0: ["Left blank.", "The stock is 69 because all numbers should be added."],
          2: ["40 + 12 = 52 after delivery.", "There are 52 kits before the handout."],
          4: ["40 + 12 - 17 = 34 kits.", "First 52, then subtract 17; I got 36."],
          5: ["After delivery there are 52 kits. Giving out 17 leaves 35.",
              "40 + 12 - 17 = 35 kits.",
              "The movements are a net loss of five kits (12 - 17), so 40 - 5 = 35 remain."]}),
        ("Q2", "Independently assume 35 kits remain. Reserve 8 and pack the rest in groups of 5. Give the number of full packs and loose kits.",
         "Correctly finds that 27 kits are available after the reservation.",
         "Finds five full packs but omits or miscomputes the loose kits.",
         "Subtracts the reserve and uses quotient and remainder to find five full packs and two loose kits.",
         {0: ["Left blank.", "There are 7 full packs with none left."],
          2: ["35 - 8 = 27 kits can be packed.", "Set the eight aside; that leaves 27."],
          4: ["27 kits fit in five full packs.", "27 divided into groups of five gives five packs and three loose."],
          5: ["35 - 8 = 27. Five packs use 25, leaving 2 loose.",
              "27 = 5 x 5 + 2, so five full packs and two loose kits.",
              "Reserve 8. Pack 25 of the remaining 27 into groups of five; two cannot fill a pack."]}),
    ]),
    "04-written-explanation": ("Testing a workshop booking form", [
        ("Q1", "Capacity is 12 and 11 seats are booked. Write a test of the last seat that includes the action and observable postconditions.",
         "Describes booking the last seat without an observable expected result.",
         "Expects the booking to succeed but omits the final booked count.",
         "Books one seat from the stated setup and expects a success confirmation and a booked count of 12.",
         {0: ["Left blank.", "Delete the workshop and make sure there are no attendees."],
          2: ["Book the twelfth seat.", "With 11 already booked, submit one more booking."],
          4: ["Submit one booking and expect a confirmation.", "The final seat should be accepted and show success."],
          5: ["From 11 of 12, book once. Assert a confirmation and 12 seats booked.",
              "Submit a valid attendee while one seat is free. Check the success message and that the workshop is full at 12.",
              "Book one place at 11 bookings. Verify the new attendee is confirmed and the displayed count increments to 12."]}),
        ("Q2", "At full capacity, write a test for another booking. Explain what must stay unchanged.",
         "Attempts one extra booking without giving the expected result.",
         "Expects rejection but does not check the resulting booking count.",
         "Attempts another booking at 12, expects a clear rejection, and checks the booked count remains 12.",
         {0: ["Left blank.", "The app should accept a thirteenth booking."],
          2: ["At 12 booked, submit another attendee.", "Try to reserve one more place when full."],
          4: ["At capacity submit a booking and expect a full message.", "The attempted extra booking should be rejected."],
          5: ["At 12 of 12, submit a valid new attendee. Expect a full message and verify the count stays 12.",
              "Attempt another registration with no free seats. Assert rejection and verify there are still 12 bookings.",
              "From a full workshop, book once. Verify the form says full and the booked count does not increase from 12."]}),
    ]),
}

SCORES = [(5, 5)] * 3 + [(5, 4), (4, 5), (5, 2), (2, 5),
                          (4, 4), (2, 4), (4, 2), (2, 2)] + [(0, 0), (2, 0), (0, 2), (0, 0)]
TEAL = colors.HexColor("#145451")
INK = colors.HexColor("#202528")
TITLE = ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=24, leading=29, textColor=INK)
LABEL = ParagraphStyle("label", fontName="Helvetica-Bold", fontSize=12, leading=17, textColor=TEAL)
BODY = ParagraphStyle("body", fontSize=12, leading=18, textColor=INK)


def write_pdf(path, title, label, sections):
    document = SimpleDocTemplate(str(path), pagesize=letter, topMargin=64, bottomMargin=64,
                                 leftMargin=64, rightMargin=64, title=title, invariant=True)
    flow = [Paragraph(escape(label), LABEL), Spacer(1, 12), Paragraph(escape(title), TITLE), Spacer(1, 27)]
    for heading, content in sections:
        flow.extend([Paragraph(escape(heading), LABEL), Spacer(1, 5),
                     Paragraph(escape(content), BODY), Spacer(1, 21)])
    document.build(flow)


def write_csv(path, headers, rows):
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(headers)
        writer.writerows(rows)


def generate():
    roster = [(f"Fixture Student {i:02d}", f"eval{i:02d}") for i in range(1, 16)]
    write_csv(ROOT / "roster.csv", ("Name", "SIS Login ID"), roster)
    for slug, (title, criteria) in ASSIGNMENTS.items():
        folder = ROOT / slug
        submissions = folder / "submissions"
        submissions.mkdir(parents=True, exist_ok=True)
        write_pdf(folder / "questions.pdf", title, "Synthetic evaluation assignment",
                  [(f"{label} / 5 points", question) for label, question, *_ in criteria])
        rubric = [
            {"label": label, "maxPoints": 5, "fullCreditDescription": full,
             "partialCreditLevels": [{"points": 2, "description": two}, {"points": 4, "description": four}]}
            for label, _, two, four, full, _ in criteria
        ]
        notes = {row["label"]: {0: "No credit: blank or incorrect without qualifying work.",
                                2: row["partialCreditLevels"][0]["description"],
                                4: row["partialCreditLevels"][1]["description"],
                                5: row["fullCreditDescription"]} for row in rubric}
        (folder / "answer-key.txt").write_text(
            "\n".join(f"{label} ({points} points): {reason}" for label, grades in notes.items()
                      for points, reason in grades.items()), encoding="utf-8")
        results = []
        for index, designation in enumerate(SCORES):
            student_id = roster[index][1]
            filename = f"{student_id}__{slug}.pdf"
            sections = [(criterion[0], criterion[-1][points][index % len(criterion[-1][points])])
                        for criterion, points in zip(criteria, designation)]
            write_pdf(submissions / filename, title, f"Synthetic submission / {student_id}", sections)
            scores = [{"criterion": label, "points": points, "rationale": notes[label][points]}
                      for (label, _), points in zip(sections, designation)]
            results.append({"studentId": student_id, "filename": filename, "scores": scores,
                            "total": sum(designation)})
        (folder / "expected-scores.json").write_text(
            json.dumps({"rubric": rubric, "submissions": results}, indent=2) + "\n", encoding="utf-8")
        write_csv(folder / "upload-manifest.csv", ("filename", "sis_login_id"),
                  [(row["filename"], row["studentId"]) for row in results])


if __name__ == "__main__":
    generate()
