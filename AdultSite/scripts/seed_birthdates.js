const { db } = require('../server/db');

const BIRTHDATES = {
  // Ages 19-20 (born 2006-2007)
  'Goldie': '2007-02-14',
  'Henessy': '2006-11-20',
  'Holly Morgan': '2006-05-12',
  'Ivi Rein': '2006-03-18',
  'Lilly Bella': '2005-12-10',
  'Shane Blair': '2005-10-25',
  'Tracy Delicious': '2005-09-08',
  'Michelle': '2005-07-14',
  'Coco Rose': '2005-06-20',
  'Hannah Hunter': '2005-04-18',

  // Ages 21-22 (born 2004-2005)
  'Ginger B': '2004-11-15',
  'Kittina Clairette': '2004-10-22',
  'Maria Rya': '2004-08-19',
  'Penelope Woods': '2004-06-25',
  'Sharon White': '2004-05-12',
  'Candice Demellza': '2004-04-15',
  'Gina Devine': '2004-02-10',
  'Dani Blu': '2003-11-05',
  'Kiera King': '2003-10-18',
  'Monika May': '2003-08-22',
  'Sapphira': '2003-07-14',
  'Taissia Shanti': '2003-06-19',
  'Kiarra Kai': '2003-04-11',
  'Nataly': '2003-03-18',
  'Candie Luciani': '2003-02-25',
  'Alicia Trece': '2003-01-15',

  // Ages 23-24 (born 2002-2003)
  'Dee Vine': '2002-12-01',
  'Kimora Quin': '2002-10-14',
  'Sandra': '2002-09-17',
  'Kelly Kline': '2002-07-22',
  'Niki Lee Young': '2002-06-15',
  'Alexa Rydell': '2002-05-10',
  'Ariana Grand': '2002-03-20',
  'Christen Courtney': '2002-02-14',
  'Lana Lopez': '2001-11-15',
  'Riley Anne': '2001-08-22',
  'Adrianna Russo': '2001-05-14',
  'Black Angel': '2001-02-18',

  // Ages 25-27 (born 1999-2001)
  'Aria Alexander': '2000-03-10',
  'Foxxi Black': '1999-10-15',
  'Sasha Sparrow': '1999-08-09',
  'Stacy Cruz': '1999-05-12',
  'Eliza Jane': '1998-09-14',
  'Kimmy Kimm': '1998-07-11',
  'Mia Split': '1998-10-12',
  'Valentina Bianco': '1998-01-15',

  // Ages 28-30 (born 1996-1998)
  'Gina Valentina': '1997-02-18',
  'Eliza Ibarra': '1997-03-25',
  'Nomi Melone': '1997-04-14',
  'Elsa Jean': '1996-09-01',
  'Jewelz Blu': '1996-08-16',
  'Daisy Stone': '1996-07-25',
  'Megan Rain': '1996-06-12',
  'Amara Romani': '1996-03-18',
  'Vanessa Angel': '1996-10-28',
  'Zafira': '1996-11-20',
  'Alina Lopez': '1995-09-06',
  'Uma Jolie': '1995-04-05',

  // Ages 31-35 (born 1991-1995)
  'Clara G': '1994-06-12',
  'Elena Koshka': '1994-02-25',
  'Alexis Crystal': '1993-12-18',
  'Ariana Marie': '1993-11-15',
  'Carmen Caliente': '1993-10-18',
  'Natalia Starr': '1993-03-22',
  'Zuzana Z': '1993-02-14',
  'Jenna Sativa': '1992-11-12',
  'Mia Malkova': '1992-07-01',
  'Adriana Chechik': '1991-11-04',

  // Ages 36+ (veterans)
  'AJ Applegate': '1989-09-23',
  'Luna Star': '1989-02-14',
  'Anikka Albrite': '1988-08-07',
  'Black Angelica': '1988-05-19',
  'Jada Stevens': '1988-01-28',
  'Asa Akira': '1986-01-03',
  'Cindy Hope': '1985-10-25',
  'Kayden Kross': '1985-09-15',
  'Alexis Texas': '1985-05-25',
  'Kristina Rose': '1984-09-22',
  'Sophia Santi': '1981-12-06',
  'Sunny Lane': '1980-02-02'
};

const updateStmt = db.prepare(`
  UPDATE models 
  SET birthdate = ? 
  WHERE LOWER(name) = LOWER(?) AND (birthdate IS NULL OR birthdate = '')
`);

let updated = 0;
for (const [name, bday] of Object.entries(BIRTHDATES)) {
  const res = updateStmt.run(bday, name);
  if (res.changes > 0) updated += res.changes;
}

console.log(`Updated birthdate for ${updated} models.`);
