const labels = {
personalOrder:['Personal rating','Persönliche Bewertung'],
range:['Minimum exceeds maximum.','Das Minimum ist größer als das Maximum.'],
library:['Library','Bibliothek'], settings:['Settings','Einstellungen'], data:['Import & export','Import & Export'],
close:['Close','Schließen'],save:['Save','Speichern'],clear:['Remove rating','Wertung entfernen'],rate:['My rating','Meine Wertung'],
bad:['Check the value and step size.','Wert und Schrittweite prüfen.'],conflict:['Rating changed. Reopen to refresh.','Wertung geändert. Bitte erneut öffnen.'],
error:['Request failed. Please try again.','Anfrage fehlgeschlagen. Bitte erneut versuchen.'],loading:['Loading…','Laden…'],
Step:['Step size','Schrittweite'],Color:['Star color','Sternfarbe'],Badges:['Poster ratings','Posterwertungen'],Corner:['Position','Position'],
Style:['Display','Darstellung'],Theme:['Theme','Design'],Language:['Language','Sprache'],Order:['Sort by','Sortierung'],
hover:['On hover or focus','Bei Maus oder Fokus'],always:['Always','Immer'],off:['Off','Aus'],
'top-left':['Top left','Oben links'],'top-right':['Top right','Oben rechts'],'bottom-left':['Bottom left','Unten links'],'bottom-right':['Bottom right','Unten rechts'],
star:['Star and score','Stern und Wert'],number:['Score only','Nur Wert'],pill:['Score out of 10','Wert von 10'],
auto:['Automatic','Automatisch'],dark:['Dark','Dunkel'],light:['Light','Hell'],de:['Deutsch','Deutsch'],en:['English','English'],
all:['All','Alle'],rated:['Rated','Bewertet'],unrated:['Unrated','Unbewertet'],high:['Highest first','Höchste zuerst'],low:['Lowest first','Niedrigste zuerst'],title:['Title A–Z','Titel A–Z'],
Movie:['Movies','Filme'],Series:['Series','Serien'],Episode:['Episodes','Folgen'],kind:['Type','Medientyp'],status:['Rating','Bewertung'],
min:['Minimum','Minimum'],max:['Maximum','Maximum'],search:['Search titles','Titel suchen'],show:['Apply','Anwenden'],
avg:['Average','Durchschnitt'],total:['Titles','Titel'],distribution:['Distribution by whole point','Verteilung nach ganzen Punkten'],
prev:['Previous','Zurück'],next:['Next','Weiter'],empty:['No matching titles','Keine passenden Titel'],
scope:['Current library only','Nur aktuelle Bibliothek'],download:['Download my ratings as CSV','Meine Wertungen als CSV laden'],
upload:['Preview CSV','CSV prüfen'],replace:['Replace','Ersetzen'],same:['Unchanged','Unverändert'],new:['New','Neu'],missing:['No match','Kein Treffer'],
ambiguous:['Ambiguous','Mehrdeutig'],duplicate:['Duplicate','Doppelt'],invalid:['Invalid','Ungültig'],import:['Import','Importieren'],
overwrite:['Overwrite existing ratings','Vorhandene Wertungen überschreiben'],saved:['Saved','Gespeichert'],skipped:['Skipped','Übersprungen'],
csv:['Check CSV format (UTF-8, max. 20 MB).','CSV-Format prüfen (UTF-8, max. 20 MB).'],
info:['Personal Ratings, IMDb, Letterboxd or Trakt CSV. Letterboxd stars are doubled. Only unique matches can be imported.','CSV aus Personal Ratings, IMDb, Letterboxd oder Trakt. Letterboxd-Sterne werden verdoppelt. Nur eindeutige Treffer lassen sich importieren.']
};
export function translate(lang) {
    const de = (lang==='auto' ? document.documentElement.lang || navigator.language : lang).toLowerCase().startsWith('de');
    return key=>labels[key]?.[de?1:0] ?? String(key);
}

