'use strict';
// Catálogo. Cada línea: título | artista(s) | año | otros títulos válidos | otros nombres válidos del artista
// Varios artistas se separan con " / " (basta con acertar uno). Para añadir canciones, copia una línea.
const ES = `
Mediterráneo|Joan Manuel Serrat|1971
Eres tú|Mocedades|1973
Libre|Nino Bravo|1972
Un beso y una flor|Nino Bravo|1972
Noelia|Nino Bravo|1972
Te quiero, te quiero|Nino Bravo|1970
América, América|Nino Bravo|1973|América
Soy un truhán, soy un señor|Julio Iglesias|1977|Soy un truhán
Gwendolyne|Julio Iglesias|1970
Porque te vas|Jeanette|1974
Soy rebelde|Jeanette|1971
Borriquito|Peret|1971|Borriquito como tú
El jardín prohibido|Sandro Giacobbe|1975
Gavilán o paloma|Pablo Abraira|1977
Vivir así es morir de amor|Camilo Sesto|1978|Morir de amor
Algo de mí|Camilo Sesto|1971
Melina|Camilo Sesto|1975
Mi querida España|Cecilia|1975
Un ramito de violetas|Cecilia|1974|Ramito de violetas
Libertad sin ira|Jarcha|1976
Fiesta|Raffaella Carrà|1977
Hay que venir al sur|Raffaella Carrà|1978|Para hacer bien el amor hay que venir al sur
Volando voy|Camarón de la Isla|1979||Camarón
Échame a mí la culpa|Albert Hammond|1976
Linda|Miguel Bosé|1977
Saca el güisqui cheli|Desmadre 75|1975|Saca el whisky cheli
La Ramona|Fernando Esteso|1976
El gato que está triste y azul|Roberto Carlos|1972|Un gato en la oscuridad
Devuélveme a mi chica|Hombres G|1985|Sufre mamón
Venezia|Hombres G|1985|Venecia
Marta tiene un marcapasos|Hombres G|1986
Chica de ayer|Nacha Pop|1980|La chica de ayer
Hijo de la luna|Mecano|1986
Mujer contra mujer|Mecano|1988
Me colé en una fiesta|Mecano|1982
Cruz de navajas|Mecano|1986
Hoy no me puedo levantar|Mecano|1981
La fuerza del destino|Mecano|1989
Ni tú ni nadie|Alaska y Dinarama|1984||Alaska
A quién le importa|Alaska y Dinarama|1986||Alaska
Bailando|Alaska y los Pegamoides|1982||Alaska
Cadillac solitario|Loquillo y los Trogloditas|1983||Loquillo
Insurrección|El Último de la Fila|1986
Cien gaviotas|Duncan Dhu|1986
En algún lugar|Duncan Dhu|1987
Lobo-hombre en París|La Unión|1984
Escuela de calor|Radio Futura|1984
Amante bandido|Miguel Bosé|1984
La puerta de Alcalá|Ana Belén / Víctor Manuel|1986
Resistiré|Dúo Dinámico|1988
Persiana americana|Soda Stereo|1986
La bamba|Los Lobos|1987
Querida|Juan Gabriel|1984
Cuando brille el sol|La Guardia|1988
Sabor de amor|Danza Invisible|1988
Maneras de vivir|Leño|1981
Eloise|Tino Casal|1988
Embrujada|Tino Casal|1983
La culpa fue del cha cha chá|Gabinete Caligari|1989
Ojalá que llueva café|Juan Luis Guerra|1989
La flaca|Jarabe de Palo|1996
Depende|Jarabe de Palo|1998
De música ligera|Soda Stereo|1990
Corazón partío|Alejandro Sanz|1997|Corazón partido
Pisando fuerte|Alejandro Sanz|1991
Macarena|Los del Río|1993
19 días y 500 noches|Joaquín Sabina|1999
Y nos dieron las diez|Joaquín Sabina|1992
Entre dos tierras|Héroes del Silencio|1990
Maldito duende|Héroes del Silencio|1990
Flaca|Andrés Calamaro|1997
Sin documentos|Los Rodríguez|1993
Estoy aquí|Shakira|1995
Ciega, sordomuda|Shakira|1998
Ojos así|Shakira|1998
María|Ricky Martin|1995|Un dos tres María
La copa de la vida|Ricky Martin|1998
Burbujas de amor|Juan Luis Guerra|1990
Rayando el sol|Maná|1990
Oye mi amor|Maná|1992
En el muelle de San Blas|Maná|1997|El muelle de San Blas
Chiquilla|Seguridad Social|1991
Desátame|Mónica Naranjo|1997
Experiencia religiosa|Enrique Iglesias|1995
Suavemente|Elvis Crespo|1998
Cuéntame al oído|La Oreja de Van Gogh|1998
Por la raja de tu falda|Estopa|1999
Tu calorro|Estopa|1999
La Lola|Café Quijano|1999
La camisa negra|Juanes|2004
A Dios le pido|Juanes|2002
Rosas|La Oreja de Van Gogh|2003
Puedes contar conmigo|La Oreja de Van Gogh|2003
La playa|La Oreja de Van Gogh|2000
Antes muerta que sencilla|María Isabel|2004
Aserejé|Las Ketchup|2002|The Ketchup Song
Gasolina|Daddy Yankee|2004|Dame más gasolina
La tortura|Shakira / Alejandro Sanz|2005
Caminando por la vida|Melendi|2005
Soldadito marinero|Fito & Fitipaldis|2003||Fito
Por la boca vive el pez|Fito & Fitipaldis|2006||Fito
Zapatillas|El Canto del Loco|2005
Besos|El Canto del Loco|2003
El universo sobre mí|Amaral|2005
Sin ti no soy nada|Amaral|2002
Dígale|David Bisbal|2002
Ave María|David Bisbal|2002
Bulería|David Bisbal|2004
Obsesión|Aventura|2002
Limón y sal|Julieta Venegas|2006
Colgando en tus manos|Carlos Baute / Marta Sánchez|2008
Labios compartidos|Maná|2006
Todos me miran|Gloria Trevi|2006
Rakata|Wisin & Yandel|2005
Moving|Macaco|2009
Me gustas tú|Manu Chao|2001
Despacito|Luis Fonsi / Daddy Yankee|2017
Bailando|Enrique Iglesias|2014
Súbeme la radio|Enrique Iglesias|2017
Duele el corazón|Enrique Iglesias|2016
Danza kuduro|Don Omar|2010
Vivir mi vida|Marc Anthony|2013
La bicicleta|Carlos Vives / Shakira|2016
Chantaje|Shakira / Maluma|2016
Malamente|Rosalía|2018
Con altura|Rosalía / J Balvin|2019
Mi gente|J Balvin / Willy William|2017
Ginza|J Balvin|2015
Felices los 4|Maluma|2017|Felices los cuatro
Corazón|Maluma|2017
Solamente tú|Pablo Alborán|2010
Saturno|Pablo Alborán|2017
La gozadera|Gente de Zona / Marc Anthony|2015
El perdón|Nicky Jam / Enrique Iglesias|2015
X|Nicky Jam / J Balvin|2018|Equis
Lo malo|Aitana / Ana Guerra|2018
Sofía|Álvaro Soler|2016
El mismo sol|Álvaro Soler|2015
Tusa|Karol G / Nicki Minaj|2019
Calma|Pedro Capó|2018
Échame la culpa|Luis Fonsi / Demi Lovato|2017
Tocado y hundido|Melendi|2014
Cheque al portamor|Melendi|2012
Ay mamá|Rigoberta Bandini|2021
SloMo|Chanel|2022|Slow Mo
Zorra|Nebulossa|2023
Despechá|Rosalía|2022
Saoko|Rosalía|2022
La fama|Rosalía / The Weeknd|2021
Tití me preguntó|Bad Bunny|2022
Me porto bonito|Bad Bunny / Chencho Corleone|2022
Dákiti|Bad Bunny / Jhayco|2020
DtMF|Bad Bunny|2025|Debí tirar más fotos
Baile inolvidable|Bad Bunny|2025
TQG|Karol G / Shakira|2023|Te quedó grande
Provenza|Karol G|2022
Bichota|Karol G|2020
Si antes te hubiera conocido|Karol G|2024
Pepas|Farruko|2021
Tacones rojos|Sebastián Yatra|2021
Todo de ti|Rauw Alejandro|2021
Quevedo: Bzrp Music Sessions, Vol. 52|Bizarrap / Quevedo|2022|Quédate;Quevedo Session 52;Sesión 52;Session de Quevedo
Shakira: Bzrp Music Sessions, Vol. 53|Bizarrap / Shakira|2023|Shakira Session 53;Sesión 53;Session de Shakira;Las mujeres ya no lloran;Pa tipos como tú
Columbia|Quevedo|2023
Hawái|Maluma|2020
Formentera|Aitana / Nicki Nicole|2022
Las babys|Aitana|2023
Monotonía|Shakira / Ozuna|2022
Te felicito|Shakira / Rauw Alejandro|2022
Ella baila sola|Eslabon Armado / Peso Pluma|2023
La bachata|Manuel Turizo|2022
Gata Only|FloyyMenor / Cris Mj|2024
Potra salvaje|Isabel Aaiún|2023
Nochentera|Vicco|2022
`;
const INT = `
Bohemian Rhapsody|Queen|1975
We Will Rock You|Queen|1977
Don't Stop Me Now|Queen|1978
Dancing Queen|ABBA|1976
Mamma Mia|ABBA|1975
Waterloo|ABBA|1974
Hotel California|Eagles|1976
Stayin' Alive|Bee Gees|1977
Y.M.C.A.|Village People|1978|YMCA
I Will Survive|Gloria Gaynor|1978
September|Earth, Wind & Fire|1978
Imagine|John Lennon|1971
Let It Be|The Beatles|1970
Stairway to Heaven|Led Zeppelin|1971
Smoke on the Water|Deep Purple|1972
Another Brick in the Wall, Pt. 2|Pink Floyd|1979|Another Brick in the Wall;The Wall
Daddy Cool|Boney M.|1976
Rasputin|Boney M.|1978
London Calling|The Clash|1979
Your Song|Elton John|1970
Heart of Glass|Blondie|1978
Don't Stop 'Til You Get Enough|Michael Jackson|1979
Highway to Hell|AC/DC|1979||ACDC
Superstition|Stevie Wonder|1972
Sultans of Swing|Dire Straits|1978
No Woman, No Cry|Bob Marley & The Wailers|1974||Bob Marley
You're the One That I Want|John Travolta / Olivia Newton-John|1978
Billie Jean|Michael Jackson|1982
Thriller|Michael Jackson|1982
Beat It|Michael Jackson|1982
Like a Virgin|Madonna|1984
Like a Prayer|Madonna|1989
Take On Me|a-ha|1985||Aha
Every Breath You Take|The Police|1983
Sweet Dreams (Are Made of This)|Eurythmics|1983
Girls Just Want to Have Fun|Cyndi Lauper|1983|Girls Just Wanna Have Fun
Livin' on a Prayer|Bon Jovi|1986|Living on a Prayer
The Final Countdown|Europe|1986
Eye of the Tiger|Survivor|1982
Sweet Child O' Mine|Guns N' Roses|1987|Sweet Child of Mine|Guns and Roses
I Want to Break Free|Queen|1984
Under Pressure|Queen / David Bowie|1981
Wake Me Up Before You Go-Go|Wham!|1984|Wake Me Up
Careless Whisper|George Michael|1984||Wham!
With or Without You|U2|1987
Africa|Toto|1982
I Wanna Dance with Somebody (Who Loves Me)|Whitney Houston|1987
Never Gonna Give You Up|Rick Astley|1987
Purple Rain|Prince|1984
Don't You (Forget About Me)|Simple Minds|1985
The Best|Tina Turner|1989|Simply the Best
Flashdance... What a Feeling|Irene Cara|1983|What a Feeling;Flashdance
Footloose|Kenny Loggins|1984
Tainted Love|Soft Cell|1981
Start Me Up|The Rolling Stones|1981
Jump|Van Halen|1983
Smells Like Teen Spirit|Nirvana|1991
Wonderwall|Oasis|1995
Wannabe|Spice Girls|1996
...Baby One More Time|Britney Spears|1998
I Want It That Way|Backstreet Boys|1999
Losing My Religion|R.E.M.|1991||REM
Nothing Compares 2 U|Sinéad O'Connor|1990|Nothing Compares to You
Enjoy the Silence|Depeche Mode|1990
Zombie|The Cranberries|1994
What Is Love|Haddaway|1993
Rhythm Is a Dancer|Snap!|1992
Barbie Girl|Aqua|1997
Believe|Cher|1998
My Heart Will Go On|Céline Dion|1997|Titanic
I Will Always Love You|Whitney Houston|1992
Creep|Radiohead|1992
Bitter Sweet Symphony|The Verve|1997
Nothing Else Matters|Metallica|1991
Under the Bridge|Red Hot Chili Peppers|1991
Black or White|Michael Jackson|1991
Gangsta's Paradise|Coolio|1995
Torn|Natalie Imbruglia|1997
Mambo No. 5 (A Little Bit of...)|Lou Bega|1999|Mambo Number Five;Mambo número 5
Livin' la Vida Loca|Ricky Martin|1999|Living la vida loca;La vida loca
Blue (Da Ba Dee)|Eiffel 65|1998
Basket Case|Green Day|1994
The Rhythm of the Night|Corona|1993
Smooth|Santana / Rob Thomas|1999
Crazy in Love|Beyoncé / Jay-Z|2003
Viva la Vida|Coldplay|2008
The Scientist|Coldplay|2002
Yellow|Coldplay|2000
Seven Nation Army|The White Stripes|2003
Mr. Brightside|The Killers|2003|Mister Brightside
Umbrella|Rihanna|2007
Poker Face|Lady Gaga|2008
Bad Romance|Lady Gaga|2009
I Gotta Feeling|The Black Eyed Peas|2009
Hips Don't Lie|Shakira|2006
Toxic|Britney Spears|2003
Oops!... I Did It Again|Britney Spears|2000|Oops
Rehab|Amy Winehouse|2006
Back to Black|Amy Winehouse|2006
Hey Ya!|OutKast|2003
Lose Yourself|Eminem|2002
In the End|Linkin Park|2000
Numb|Linkin Park|2003
Can't Get You Out of My Head|Kylie Minogue|2001
Boulevard of Broken Dreams|Green Day|2004
Complicated|Avril Lavigne|2002
Sex on Fire|Kings of Leon|2008
Single Ladies (Put a Ring on It)|Beyoncé|2008
You're Beautiful|James Blunt|2004
Crazy|Gnarls Barkley|2006
Chasing Cars|Snow Patrol|2006
Feel Good Inc.|Gorillaz|2005|Feel Good
It's My Life|Bon Jovi|2000
Rolling in the Deep|Adele|2010
Someone Like You|Adele|2011
Shape of You|Ed Sheeran|2017
Perfect|Ed Sheeran|2017
Thinking Out Loud|Ed Sheeran|2014
Uptown Funk|Mark Ronson / Bruno Mars|2014
Happy|Pharrell Williams|2013||Pharrell
Get Lucky|Daft Punk / Pharrell Williams|2013
Counting Stars|OneRepublic|2013
Wake Me Up|Avicii|2013
Shallow|Lady Gaga / Bradley Cooper|2018
bad guy|Billie Eilish|2019
Blinding Lights|The Weeknd|2019
Roar|Katy Perry|2013
Firework|Katy Perry|2010
Gangnam Style|PSY|2012
Somebody That I Used to Know|Gotye|2011
Call Me Maybe|Carly Rae Jepsen|2011
Radioactive|Imagine Dragons|2012
Believer|Imagine Dragons|2017
Shake It Off|Taylor Swift|2014
Blank Space|Taylor Swift|2014
Sorry|Justin Bieber|2015
Titanium|David Guetta / Sia|2011
Royals|Lorde|2013
Take Me to Church|Hozier|2013
Cheap Thrills|Sia|2016
Dance Monkey|Tones and I|2019
We Found Love|Rihanna / Calvin Harris|2011
All About That Bass|Meghan Trainor|2014
Havana|Camila Cabello|2017
Levitating|Dua Lipa|2020
Houdini|Dua Lipa|2023
Cold Heart|Elton John / Dua Lipa|2021
As It Was|Harry Styles|2022
Flowers|Miley Cyrus|2023
drivers license|Olivia Rodrigo|2021
good 4 u|Olivia Rodrigo|2021|Good for You
vampire|Olivia Rodrigo|2023
Easy on Me|Adele|2021
Bad Habits|Ed Sheeran|2021
Shivers|Ed Sheeran|2021
STAY|The Kid LAROI / Justin Bieber|2021
Heat Waves|Glass Animals|2020
Save Your Tears|The Weeknd|2020
ZITTI E BUONI|Måneskin|2021
I WANNA BE YOUR SLAVE|Måneskin|2021
Anti-Hero|Taylor Swift|2022
About Damn Time|Lizzo|2022
Unholy|Sam Smith / Kim Petras|2022
BIRDS OF A FEATHER|Billie Eilish|2024
What Was I Made For?|Billie Eilish|2023
Espresso|Sabrina Carpenter|2024
Beautiful Things|Benson Boone|2024
APT.|ROSÉ / Bruno Mars|2024|Apartment;Apateu
Die With A Smile|Lady Gaga / Bruno Mars|2024
Good Luck, Babe!|Chappell Roan|2024
TEXAS HOLD 'EM|Beyoncé|2024
Dynamite|BTS|2020
Lose Control|Teddy Swims|2023
I'm Good (Blue)|David Guetta / Bebe Rexha|2022
Golden|HUNTR/X|2025||Huntrix;Kpop Demon Hunters
Ordinary|Alex Warren|2025
`;
function leer(texto, idioma) {
  return texto.trim().split('\n').map((l) => {
    const [titulo, artistas, anio, altT, altA] = l.split('|').map((x) => x.trim());
    const lista = artistas.split(' / ');
    return {
      id: idioma + ':' + titulo + ':' + lista[0],
      titulo, artistas: lista, artista: lista.join(' y '), anio: +anio,
      decada: Math.floor(+anio / 10) * 10, idioma,
      altTitulos: altT ? altT.split(';') : [], altArtistas: altA ? altA.split(';') : [],
    };
  });
}
module.exports = [...leer(ES, 'es'), ...leer(INT, 'int')];
