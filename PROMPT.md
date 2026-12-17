
# Proyecto: "Truco UY" — Truco uruguayo multijugador en 3D

Sos un desarrollador senior full-stack y game developer. Vas a construir de punta a punta un juego web de **Truco uruguayo** en 3D, jugable desde el navegador sin descargar nada, instalable como app (PWA), publicado en **GitHub Pages**, con multijugador online, bots, ELO y ranking mundial.

Tenés permiso para instalar todas las dependencias que necesites. Trabajá por fases, hacé commits chicos y descriptivos, y al terminar cada fase decime qué hiciste y qué tengo que hacer yo (por ejemplo, crear una cuenta o pegar una clave).

## 1. Stack técnico (obligatorio salvo que tengas una razón fuerte y me la expliques)

- **Frontend:** Vite + React + TypeScript
- **3D:** Three.js con React Three Fiber + @react-three/drei (+ postprocessing para luces y ambiente)
- **Estado:** Zustand
- **Animaciones de UI:** Framer Motion
- **Backend (gratis):** Supabase
    - Auth (anónimo para jugar rápido + Google y email para cuentas con ranking)
    - Postgres para usuarios, ELO, historial, monedas e inventario de la tienda
    - Realtime (canales) para las partidas online
    - Edge Functions para validar jugadas y calcular ELO del lado del servidor (anti-trampa)
- **PWA:** vite-plugin-pwa (manifest, íconos, service worker, modo offline para jugar contra bots)
- **Deploy:** GitHub Actions → GitHub Pages (configurá bien el `base` de Vite con el nombre del repo)
- **Tests:** Vitest para el motor de reglas (es lo más crítico)

Las claves de Supabase van en variables de entorno (`.env` local + GitHub Secrets en el workflow). Nunca commitees claves. Incluí un `.env.example`.

## 2. Arquitectura

```
/src
  /engine   → motor de reglas PURO en TypeScript (sin React, sin red).
              Reutilizable en cliente y Edge Functions.
  /bot      → IA de los bots (3 dificultades)
  /net      → capa multiplayer (Supabase Realtime)
  /scenes   → escenas 3D (mesa, bar, menú)
  /ui       → menús, HUD, tienda, ranking, perfil
  /store    → Zustand
/public
  frases.json → frases de los cantos (editable por mí sin tocar código)
  reglas.json → textos de la pestaña Reglas (editable)
  senas.json  → señas de cada carta (editable)
  /textures   → dorsos de cartas, mesa, etc.
/supabase
  /migrations → SQL de tablas, RLS y funciones
  /functions  → Edge Functions (jugada, timeout, elo, matchmaking)
```

El motor (`/engine`) tiene que ser determinista y testeable: recibe estado + acción y devuelve el nuevo estado o un error.

## 3. Reglas: Truco URUGUAYO (reglamento oficial del juego)

Implementá EXACTAMENTE estas reglas. Son las que usamos nosotros y mandan sobre cualquier otra fuente. Lo que pueda variar va en `src/engine/config.ts`, pero los valores por defecto son estos.

### 3.1 Objetivo

- Gana el equipo que llega primero al total de puntos acordado (normalmente 30 o 40; configurable por partida, ver 4.1).
- El puntaje se divide en **malas** y **buenas**: en un partido a 30, los primeros 15 son las malas y los segundos 15 las buenas.

### 3.2 Cartas y jerarquía

Baraja española sin 8, sin 9 y sin comodines (40 cartas). Se reparten 3 cartas a cada jugador y se da vuelta una carta: la **muestra**. El palo de la muestra define las piezas.

De mayor a menor:

1. **Piezas** (del palo de la muestra): 2, 4, 5, 11 (**Perico**), 10 (**Perica**).
2. **Matas:** 1 de espadas, 1 de bastos (**matas de arriba**); 7 de espadas, 7 de oros (**matas de abajo**).
3. **Resto:** cualquier 3; cualquier 2 (salvo el de la muestra); cualquier 1 (salvo las matas); cualquier 12; cualquier 11 (salvo el de la muestra); cualquier 10 (salvo el de la muestra); cualquier 7 (salvo las matas); cualquier 6; cualquier 5 (salvo el de la muestra); cualquier 4 (salvo el de la muestra).

**Regla del 12:** si la carta que se dio vuelta como muestra es una pieza (2, 4, 5, 11 o 10), el **12 del mismo palo** toma el valor de esa pieza.

### 3.3 Valor de las cartas para envido y flor

- 2 de la muestra = 30, 4 = 29, 5 = 28, 11 = 27, 10 = 27.
- El resto vale su número, salvo los 10, 11 y 12 que no son de la muestra: valen 0 y se llaman **"negras"**.

### 3.4 Desarrollo de la ronda (manos, pardas)

- Empieza el jugador a la **derecha de quien repartió** y sigue en orden.
- Cada "mano" la gana quien tira la carta más alta. **En equipos cuenta la carta más alta jugada por cada equipo.**
- La ronda se gana con el **mejor de tres manos**. La mano siguiente la empieza quien ganó la anterior. El equipo que perdió la primera está obligado a ganar la segunda.
- **Pardas** (empate de cartas más altas):
    - Primera parda → gana quien gane la segunda.
    - Primera y segunda pardas → gana quien gane la tercera.
    - Las tres pardas → gana el equipo del jugador más cercano a la derecha de quien repartió.
    - Si la tercera es parda → gana el equipo que ganó la primera.
- Al final de cada ronda se rota quién reparte.

### 3.5 Envido

- Se canta **antes de jugar la primera carta**. Si alguien tiene **flor**, el envido no se juega (se deja de lado).
- Cantos: **Envido, Real envido, Falta envido.** El rival puede **"revirar"** (volver a cantar envido, real envido o falta envido). Si se quiere el reviro, se **suman** los puntos para el ganador (ej.: Envido-Envido = 4 puntos).
- Puntajes:

| Canto | No querido | Querido |
|---|---|---|
| Envido | 1 | 2 |
| Real envido | 1 | 3 |
| Falta envido | 1 | Lo que le falta al que va ganando para terminar el partido |

- Si se rechaza un reviro, el que cantó se lleva lo acumulado hasta el canto anterior (configurable).

**Cómo se calcula el tanto:**

- **Con una pieza:** el valor de la pieza + la carta más alta de las otras dos. Ej.: 4 de la muestra (29) + un 5 + un 3 = 29 + 5 = **34**.
- **Sin pieza, con 2 del mismo palo:** se suman y se agregan 20. Ej.: 7 y 5 de basto = 7 + 5 + 20 = **32**.
- **Sin pieza y 3 palos distintos:** vale la carta más alta.
- El envido máximo es **37** (2 de la muestra + un 7).

### 3.6 Flor

**El truco uruguayo se juega siempre con flor.** No existe la opción de jugar sin ella: ni al crear partida, ni en las salas, ni en la configuración.

- La flor **se canta**: no es automática, la canta cada jugador (botón "Flor"). Si se calla, se castiga (ver 3.12, punto 7). Hay flor con:
    - 3 cartas del mismo palo;
    - al menos 2 piezas;
    - 1 pieza y las otras dos cartas del mismo palo.
- Si el rival también tiene flor, puede responder y se abre el desafío con estos cantos: **Flor, Con flor envido, Contra flor al resto.**
- Puntajes:
    - **Flor:** 3 puntos.
    - **Con flor envido:** 3 puntos + la modalidad de envido elegida. Querido: 5 puntos. No querido: 4 puntos.
    - **Contra flor al resto no querida:** 3 puntos para el desafiante, y el que no quiso pierde los puntos de su flor.
    - **Contra flor al resto querida:** la flor con más puntos **gana el partido**.
    - Si los que tienen flor dicen **"La mía es flor"**, los 3 puntos se los lleva la flor de mayor puntaje (se cuenta al terminar la ronda).

**Cómo se calcula la flor:** se suman las 3 cartas. Si hay más de una pieza, la más alta vale completa y las demás piezas suman **solo su último dígito**. Las negras suman 0.

- Ej.: 2 y 5 de la muestra + un 10 de otro palo = 30 + 8 + 0 = **38**.
- Máximo: 2, 4 y 5 de la muestra = 30 + 9 + 8 = **47**.

### 3.7 Truco

- En su turno, en cualquier mano, un jugador puede **gritar truco**. El equipo rival tiene que aceptar o no.
- Gritos: **Truco → Retruco → Vale cuatro.** Los gritos se **alternan entre equipos**: el que dijo truco no puede decir retruco; la palabra la tiene el rival, y así sucesivamente.

| Grito | No querido | Querido |
|---|---|---|
| Truco | 1 | 2 |
| Retruco | 2 | 3 |
| Vale cuatro | 3 | 4 |

- Ronda sin gritos: 1 punto para el ganador. **Me voy al mazo:** el rival se lleva lo que valía la ronda en ese momento.

### 3.8 Echar los perros ("A ley de juego está todo dicho")

- Antes de repartir la ronda siguiente, un equipo puede cantar juntos **Contra flor al resto, Falta envido y Truco**. A eso se le llama **echar los perros**.
- El equipo al que le echaron los perros levanta sus cartas y contesta:
    - si tiene flor, si acepta o no la contra flor al resto;
    - si no tiene flor, si acepta o no la falta envido;
    - y además, si quiere o no el truco.
- Después, el equipo que echó los perros ve sus cartas: si alguien tiene flor, vale la contra flor; si no, vale la falta envido. Después se juega el truco.
- Se puede aceptar todo, pasar todo o mezclar (ej.: pasar la falta y querer el truco).
- **"En ley"** = tengo flor. **"A punto"** = no tengo flor. Ej.: "En ley se pasa y se quiere" = tengo flor, no acepto la contra flor, pero quiero el truco.
- En la interfaz, cuando te echan los perros, aparece un panel con las tres respuestas juntas.

### 3.9 Jugadores

- **1 contra 1**, **2 contra 2** (4 jugadores) y **3 contra 3** (6 jugadores). Las reglas son las mismas.
- **Pico a pico (3v3):** mientras se está en **malas**, se alternan rondas de 3 contra 3 y rondas de 1 contra 1, en las que cada jugador del terceto juega contra el rival que tiene sentado enfrente, uno a la vez. Configurable.

### 3.10 Tests

Escribí **tests unitarios exhaustivos** del motor que cubran TODOS los ejemplos de esta sección (34, 32, 38, 47, Envido-Envido = 4, etc.), la regla del 12, la jerarquía con cada muestra posible, todas las combinaciones de pardas, cada tabla de puntajes, el orden alternado de los gritos, la flor que anula el envido, la flor negada (callada) y su castigo, la contra flor al resto que define el partido y echar los perros.

### 3.11 Aclaraciones y decisiones (confirmadas)

Estas aclaraciones completan y desambiguan las reglas de arriba. También deben tener tests.

1. **Pardas con primera ganada:** si un equipo gana la primera mano y la segunda es parda, la ronda termina ahí y la gana el equipo que ganó la primera.
2. **Reviro de envido no querido:** el que cantó se lleva lo acumulado *querido* hasta el canto anterior. Ejemplos: Envido → Real envido no querido = **2**; Envido → Envido → Falta envido no querido = **4**.
3. **Falta envido:** por defecto vale lo que le falta al que va ganando para **terminar el partido**, esté en malas o en buenas. La variante "según malas/buenas" queda como opción de configuración (`faltaEnvidoPorMalasBuenas`), **apagada por defecto**.
4. **Con flor envido:** puntaje fijo, **5 querido** y **4 no querido**. El querido se lo lleva la flor de mayor puntaje.
5. **Contra flor al resto no querida:** el desafiante suma **6** (3 de su flor + 3 de la flor del que no quiso).
6. **Varias flores:** **3 puntos por cada flor**, aunque sean del mismo equipo.
7. **Regla del 12:** cuando el 12 toma el valor de una pieza, **cuenta como pieza para todo**: vale lo mismo en jerarquía, arma flor y suma igual en envido y flor.
8. **El envido está primero:** si te cantan truco en la primera mano antes de que hayas jugado tu carta, podés contestar con envido (o flor); el envido se resuelve primero y después se vuelve a la respuesta del truco.
9. **Echar los perros:** sin restricciones por defecto. Hay una opción de configuración para limitarlo.
10. **Respuestas en equipo:** cualquier jugador del equipo puede responder a un canto (quiero / no quiero / reviro); vale la **primera respuesta** que llega.
11. **Música:** por ahora se genera por código (síntesis con Web Audio), pero el sistema de audio queda preparado para reemplazarla después por pistas CC0 en archivos (por ejemplo `/public/audio/musica/*.mp3`) sin tocar la lógica.

### 3.12 Criterios del motor (confirmados)

Completan los huecos del reglamento. Todos tienen tests.

1. **Flor sin piezas** (3 del mismo palo): suma de las 3 cartas **+ 20** (las negras valen 0). Ej.: 7, 6 y 5 de copas = **38**. Con piezas se calcula como en 3.6, sin el +20. La versión sin el +20 queda como opción (`florSinPiezaSuma20 = false`), apagada.
2. **Empates de envido y de flor:** gana el jugador más cercano a la mano (a la derecha del que repartió).
3. **Después de una parda,** la mano siguiente la empieza la mano de la ronda.
4. **Falta envido querida dentro de una cadena** (ej.: Envido → Falta): vale la falta sola, no la suma.
5. **Reviros posibles:** Envido se puede repetir una vez (Envido-Envido); Real envido una vez; Falta envido cierra.
6. **Con el truco ya querido** no se puede cantar envido. "El envido está primero" vale solo contra el primer grito (truco).
7. **La flor la canta cada jugador** (no se canta sola). Fuentes: Wikipedia ("Truco uruguayo"), Ludoteka, Conectagames y servicioti.com.uy; no hay un reglamento oficial publicado, y ninguna fuente trata la flor callada, así que los puntos c a e son criterio propio, confirmado.
    - a. **Cuándo:** en tu turno, antes de tirar tu primera carta, o al contestar un envido o un truco de la primera mano (Ludoteka). El rival no se entera hasta que la cantás.
    - b. **La flor anula el envido:** si alguien canta flor, el envido no se juega, aunque ya se hubiera cantado (Wikipedia, Ludoteka). Si te cantan envido y tenés flor, contestás "Flor" y el envido queda anulado.
    - c. **Envido teniendo flor:** se puede. Si cantás o contestás (quiero, no quiero o reviro) un envido sin cantar la flor, la callaste: el envido se juega normal con tu tanto y ya no podés cantar la flor.
    - d. **Si tirás tu primera carta sin cantarla,** la perdiste.
    - e. **Flor negada:** al terminar la ronda se dan vuelta las cartas. Cada flor que se calló teniendo ocasión de cantarla (habiendo hecho alguna jugada en la ronda) le da **3 puntos al otro equipo**, y el resultado del envido queda como estaba. Si la ronda termina antes de que el de la flor haya jugado, no hay castigo. Opción `penalizarFlorNegada` (prendida por defecto); apagada, la flor callada solo se pierde.
    - f. **Contrapunto:** si el otro equipo ya había cantado flor, al cantar la tuya se abre: la mía es flor (3 a la flor más alta), con flor envido o contra flor al resto. Las flores sin contrapunto se cobran (3 cada una) al terminar la primera mano, o al terminar la ronda si termina antes.
    - g. **Bots:** Medio y Difícil cantan siempre su flor (callarla nunca conviene). El Fácil a veces se olvida (30 %) y paga el castigo.
8. **Echar los perros:** si hay flor en un solo equipo, se cobra esa flor y se ignora la falta. La opción `limitarEcharPerros` deja echarlos solo al equipo que va perdiendo. No se echan antes de la primera ronda ni en el pico a pico.
9. **Pico a pico:** la primera ronda es 3v3 y después se alterna. El rango por defecto es mientras el que va ganando esté en malas. En los duelos 1v1 no se rota el repartidor; se rota una vez al terminar los tres.
10. **Me voy al mazo:** en tu turno, o cuando tu equipo tiene que contestar un truco (equivale a no quererlo). Con un envido o una flor pendientes, primero hay que contestar.
11. **Siempre con flor:** la flor es parte del reglamento y el motor no tiene ninguna opción para desactivarla.

## 4. Modos de juego

1. **Contra bots** (offline, funciona sin internet): 1v1, 2v2 o 3v3, con bots de compañeros o rivales.
    - Dificultades: **Fácil** (juega casi al azar, canta poco), **Medio** (heurísticas sólidas), **Difícil** (estima probabilidades de las cartas que faltan, mentiras y faroles calibrados, cuenta cartas jugadas, se adapta al puntaje).
    - Cada bot tiene nombre y personalidad gauchesca (más mentiroso, más conservador, etc.).
2. **Online ranked** (con ELO): matchmaking por modo (1v1, 2v2, 3v3) buscando ELO parecido y ampliando el rango con el tiempo de espera.
3. **Online pública (casual):** lista de salas abiertas que cualquiera puede ver y unirse, sin ELO. El creador elige la configuración (ver sección 4.1).
4. **Online privada:** creás una sala, compartís un código o link y entran tus amigos (no afecta el ELO). Si faltan jugadores, se rellena con bots.
5. **Partida local:** varios jugadores en el mismo dispositivo, pasando el control (opcional, si da el tiempo).

### 4.1 Configuración de cada partida (contador de tantos y reglas)

Al crear una partida contra bots, pública o privada, aparece una pantalla de **"Configurar partida"** con:

- **A cuántos puntos se juega:** 15, 18, 24, 30 (por defecto) o 40, más un valor **personalizado** (entre 6 y 60). Las "malas" y las "buenas" se calculan solas: la mitad del total.
- **Modo:** 1v1, 2v2 o 3v3.
- **Tiempo por turno:** 15 / 25 / 40 segundos o sin límite (sin límite solo en privadas y contra bots).
- **Reglas opcionales:** pica-pica sí/no (y en qué rango de puntos), señas permitidas sí/no, falta envido según malas/buenas o al total.
- **Bots de relleno:** sí/no y su dificultad.
- **Sala privada:** contraseña opcional y si se permiten espectadores.
- **Revancha:** al terminar, botón para jugar otra con la misma configuración.

Reglas para las partidas **ranked**: siempre usan la configuración estándar (30 puntos y 25 segundos), que no se puede cambiar, para que el ELO sea justo. La sala muestra su configuración en la lista de partidas públicas y en el lobby antes de entrar.

**Contador de tantos en la mesa:** se muestra con **porotos o fósforos** al estilo tradicional (cuadraditos de 5 palitos, con la diagonal), dividido en malas y buenas, más el número al costado. Cada punto que entra tiene una animación y un sonido. Se puede elegir en Opciones entre fósforos, porotos o solo números.

## 5. Multiplayer online (seguro)

- **Servidor autoritativo:** las jugadas se validan en una Edge Function usando el mismo `/engine`. El cliente nunca decide resultados.
- **Cartas ocultas:** cada mano se guarda en una tabla con RLS para que cada jugador SOLO pueda leer sus propias cartas. Nadie debe poder ver las ajenas inspeccionando la red.
- Realtime para difundir el estado público (cartas jugadas, cantos, puntajes, turno).
- **Reconexión:** si alguien se cae, tiene 60 segundos para volver. Si no vuelve, lo reemplaza un bot y la derrota cuenta para su ELO.
- **Chat** con frases rápidas predefinidas + emojis (sin chat libre en ranked, para evitar toxicidad).

## 6. Temporizador por turno

- Cada jugador tiene un tiempo por acción (por defecto **25 segundos**, configurable al crear la sala: 15/25/40).
- Mostralo como un anillo o barra alrededor del avatar que cambia de color al acercarse al final, con un tic-tac en los últimos 5 segundos.
- **Online:** el servidor guarda un `deadline`. Cuando vence, cualquier cliente puede llamar a la función `claim-timeout`, que valida con la hora del servidor y juega automáticamente la carta más baja (o responde "No quiero" si hay un canto pendiente).
- Si alguien deja vencer el tiempo 3 veces seguidas, lo reemplaza un bot.

## 7. Sistema de ELO balanceado

Usá ELO clásico:

```
Esperado_A = 1 / (1 + 10^((ELO_B - ELO_A) / 400))
Nuevo_A    = ELO_A + K * (Resultado - Esperado_A)
             // Resultado: 1 gana, 0 pierde
```

- **Así se cumple lo que quiero:** si uno con mucho ELO le gana a uno con poco, gana pocos puntos. Si uno con poco le gana a uno con mucho, gana muchos. El que pierde contra alguien mucho más bajo pierde mucho.
- **ELO inicial:** 1000.
- **K dinámico:** K = 40 en las primeras 20 partidas (provisorio), K = 24 normal, K = 16 por encima de 1800.
- **Equipos (2v2 y 3v3):** se usa el promedio de ELO de cada equipo para el esperado, y a cada jugador se le aplica el cambio de su equipo.
- **ELO separado por modo** (1v1, 2v2, 3v3) + un ELO general.
- **Opcional:** un pequeño bonus por margen de victoria (ganar 30-5 vs 30-28), con tope, configurable.
- **Ligas visuales por ELO:** Peón → Domador → Payador → Caudillo → Leyenda Oriental, con íconos.
- El cálculo se hace **solo en el servidor** (Edge Function) al terminar una partida ranked. Contra bots no se mueve el ELO.
- Después de cada partida, mostrá la animación "+18 ELO" / "−7 ELO" con el ELO esperado del rival.

## 8. Ranking mundial

- Top 100 global por modo, con avatar, nombre, liga, ELO, partidas jugadas y % de victorias.
- Tu posición siempre visible aunque no estés en el top.
- Filtros: global / semanal / amigos.
- Perfil público de cada jugador: historial de partidas, gráfico de ELO, cartas favoritas y logros.

## 9. Ambiente 3D

Quiero que el ambiente esté bueno, con onda de **boliche de campo / pulpería uruguaya** de noche:

- Mesa de madera gastada con paño verde, iluminada por una lámpara colgante que se mece apenas, luz cálida, sombras suaves, algo de humo o polvo en el aire (partículas).
- Fondo: paredes de adobe o madera, una guitarra colgada, un mate y una pava en la mesa, un poncho en una silla, una ventana con luna y grillos.
- Cartas 3D con animaciones de reparto, de jugar al centro y de darse vuelta. Hover para levantarlas.
- Cámara en primera persona desde tu silla, con un leve movimiento al pasar el mouse. Hay que poder ver a los compañeros y rivales sentados (avatares simples estilizados, low-poly).
- Música ambiente (guitarra criolla, milonga instrumental, sin copyright) + efectos de sonido (cartas, golpe en la mesa al cantar truco, vasos). Todo con control de volumen.
- **Rendimiento:** apuntá a 60 fps en una notebook común y a que funcione en celular (calidad gráfica Baja/Media/Alta en opciones).

### Barra de tragos (a la derecha)

- Barra lateral derecha estilo mostrador de pulpería, con el bolichero detrás.
- Tragos: mate, grappamiel, caña, medio y medio, vino tinto, refresco, café.
- Al pedir uno, tu avatar lo tiene en la mesa y lo ven todos (social, cosmético). Algunos son premium y se compran con monedas del juego.
- Pequeños efectos visuales divertidos y no invasivos (por ejemplo, con la grappamiel la cámara se balancea apenas 3 segundos). Que se puedan desactivar.
- Podés "invitar un trago" a otro jugador de la mesa.

## 10. Tienda y personalización

- **Moneda del juego: "Patacones".** Se ganan jugando (más por ganar, bonus diario, logros). **Sin pagos con dinero real.**
- **Dorsos de cartas** (lo principal): mínimo 12 diseños generados por código o como texturas propias. Ideas: clásico rojo y azul, bandera uruguaya, sol de mayo, ceibo, poncho, tablero de damas, cuero repujado, filete, Carnaval/candombe, Rambla de noche, dorado premium, uno animado (shader).
- También: paños de mesa, estilos de mesa, avatares, marcos de perfil, mates personalizados.
- Vista previa 3D en la tienda antes de comprar, inventario y "equipar".
- Rarezas: común, rara, épica, legendaria.
- Todo diseño tiene que ser **original** (nada de marcas ni personajes registrados).

## 11. Menú principal

Menú en 3D con la pulpería de fondo y la cámara moviéndose despacio. Opciones:

- Jugar (Rápida contra bots / Ranked / Sala privada)
- Ranking
- Tienda
- Perfil
- **Reglas** (pestaña propia, ver abajo)
- Tutorial interactivo
- Opciones (ver abajo)
- Login / Cuenta

### Pestaña de Reglas

Una pestaña **Reglas** accesible desde el menú principal y también **durante la partida** (botón "?" en la mesa). Diseño: tarjetas de papel claro sobre fondo de madera, botón "Volver" arriba a la izquierda, y un **buscador** arriba que filtra por texto en todas las secciones. Los textos salen de `/public/reglas.json` para que yo los pueda corregir sin tocar código. El contenido es exactamente el de la sección 3, organizado en estas subsecciones:

1. **Táctica y objetivo:** a cuántos puntos se juega, malas y buenas (3.1).
2. **Modo de juego:** reparto, muestra, manos, pardas, quién empieza (3.4), Envido con su tabla (3.5), Flor con sus cantos y puntajes (3.6), Truco con su tabla y la alternancia de gritos (3.7), y **Echar los perros** con "en ley" y "a punto" (3.8).
3. **Jugadores:** 1v1, 2v2, 3v3 y el pico a pico (3.9).
4. **Cartas:** jerarquía completa (piezas, matas, resto), la regla del 12 y el valor de cada carta para envido y flor (3.2, 3.3). Cada carta se muestra con un **ícono propio** (carta chica con el número y el símbolo del palo; las piezas con una "M" roja de muestra).
5. **Valor del envido:** cómo se calcula, con los ejemplos (34, 32) y el máximo de 37.
6. **Valor de la flor:** cómo se calcula, con el ejemplo (38) y el máximo de 47.
7. **Señas:** lista de las señas de cada carta (ver sección 13). Cada fila tiene una **animación en loop del avatar del juego** haciendo el gesto, el nombre de la carta y sus íconos. No uses fotos ni videos de personas reales: todo se hace con los avatares propios.
8. **Versos:** galería de versos de truco, uno por tarjeta, centrados (los de `frases.json`, más los versos tradicionales de la sección 12). Se pasa de uno a otro deslizando o con flechas.

Extras de la pestaña:

- **Calculadora de tanto:** elegís una muestra y tres cartas y te dice el envido, si hay flor y cuánto vale. Usa el mismo motor del juego.
- **Jerarquía según la muestra:** elegís el palo de la muestra y te ordena las 40 cartas de mayor a menor.
- Durante la partida, la pestaña se abre como panel lateral sin tapar la mesa ni frenar el temporizador.

### Menú de Opciones / Configuración

Se abre desde el menú principal y también **durante la partida** (botón de engranaje, sin pausar las partidas online). Todo se guarda en el dispositivo y, si estás logueado, en tu cuenta.

- **Sonido:**
    - Volumen general, música, efectos (cartas, golpes, vasos), ambiente (grillos, viento, boliche) y voces de los cantos, cada uno con su propio deslizador y su botón de silencio.
    - Leer las frases en voz alta sí/no, elegir voz y velocidad.
    - Elegir la pista de música o "aleatorio".
    - Silenciar todo cuando la pestaña no está activa.
    - Botón rápido de silencio siempre visible en la mesa.
- **Gráficos:** calidad Baja/Media/Alta, sombras, partículas (humo/polvo), límite de FPS, efectos de los tragos sí/no.
- **Partida:** valores por defecto para crear partidas (puntos, tiempo, reglas), estilo del contador (fósforos/porotos/números), confirmar antes de irse al mazo, mostrar la jerarquía de cartas según la muestra.
- **Accesibilidad:** modo daltónico, tamaño de texto, reducir movimiento, subtítulos de los cantos.
- **Cuenta:** nombre, avatar, frase favorita por canto, cerrar sesión, borrar cuenta.
- **Restablecer** todo a los valores por defecto.

## 12. Frases gauchescas que rimen (archivo editable)

Las frases van en **`/public/frases.json`** para que yo las pueda editar sin tocar código. El juego lo lee al arrancar. Si el JSON está mal formado, el juego no se rompe: usa frases por defecto y avisa en consola.

**Solo llevan frase estos 3 cantos: truco, falta envido y flor.** Todos los demás (retruco, vale cuatro, envido, real envido, con flor envido, contra flor al resto, quiero, no quiero, me voy al mazo, echar los perros) NO llevan frase: se muestran con el nombre del canto en un globo grande, con sonido y voz.

Cada frase es un array de versos, para mostrarla en el globo verso por verso:

```json
{
  "truco": [
    ["Cuando yo era chambón,",
     "a mí me asustaba el cuco,",
     "ahora te asusto yo,",
     "con falta envido y truco."]
  ],
  "falta_envido": [],
  "flor": []
}
```

### Reglas de oro (obligatorias)

1. **El canto va AL FINAL**, nunca al principio. La palabra del canto es lo último que se dice y la que cierra la rima.
2. **El canto tiene que estar METIDO EN LA FRASE**, formando parte de la imagen o de la idea. Nunca como anuncio.
    - PROHIBIDO: "le canto truco", "le digo flor", "ahí le va un envido" o cualquier fórmula de anuncio.
    - BIEN: "…pintó la noche estrellada / y en cada estrella una **flor**."
    - BIEN: "…que el querer se gana a besos / y las partidas a **truco**."
3. Los recursos que mejor funcionan son el **doble sentido** (flor de verdad, "falta" como que le falta algo), los **refranes criollos inventados** y las **imágenes de campo** donde el canto aparece como un objeto más.
4. Varios remates distintos: que no terminen todas igual.
5. **Todos los versos tienen 8 sílabas métricas (octosílabos)**, como la payada y el Martín Fierro. Se cuenta como en métrica española:
    - **Sinalefa:** la vocal final de una palabra se une con la inicial de la siguiente ("me_ha", "ta_en-vi-do" = una sílaba). La "h" no corta la sinalefa.
    - **Verso terminado en aguda** (flor, sol, yo, amor): se suma 1 sílaba.
    - **Verso terminado en esdrújula:** se resta 1.
    - Ejemplo: "pin-tó-la-no-che_es-tre-lla-da" = 8 / "y_en-ca-da_es-tre-lla_u-na-flor" = 7 + 1 (aguda) = 8.
    - Contá CADA verso antes de guardarlo. Si uno no da 8, se reescribe.

Estilo: versos tradicionales de truco del Río de la Plata. Cuartetas o tercetos con humor criollo y picardía, e imágenes de campo (rancho, pingo, ceibo, mate, luna, zorro, gallo, pulpería).

### Banco de rimas

- **truco** → cuco, saúco, trabuco, caduco, mameluco
- **falta envido** → nido, vencido, querido, olvido, dormido, vivido, ladrido, oído, ceñido
- **flor** → sol, color, amor, señor, calor, cantor, mejor

### Frases base

Incluilas todas y escribí más en el mismo estilo, hasta tener mínimo 15 por canto.

**Versos tradicionales (los aporto yo):** van en el JSON TAL CUAL, sin cambiarles ni una coma. Quedan exentos de las reglas de oro 1, 2 y 5 porque son clásicos de la mesa. Las reglas de oro son para los versos NUEVOS que escribas vos.

```
TRUCO (tradicional):

Cuando yo era chambón,
a mí me asustaba el cuco,
ahora te asusto yo,
con falta envido y truco.


FALTA ENVIDO (tradicional):

Pa' el amor soy atrevido
y bravo como as de espada,
yo nunca grito el envido
exponiendo la jugada.


FLOR (tradicionales):

Al pollo suelo comerlo
con pimienta y mucha sal.
Y a los bailes suelo ir
con una flor en el ojal.

Para pintar a mi china
no hay pinceles ni pintor,
ni rosas en los jardines
comparadas con mi flor.

Cuando me pongo a cantar,
y me voy entusiasmando,
nunca me fijo en el palo,
de la flor que estoy cantando.

Por el río Paraná
y a favor de la corriente,
venía un Cocodrilo,
con una flor entre los dientes.

Un pintor pintó la luna,
pintó la luna y el sol,
pintó la noche estrellada
y en cada estrella una flor.

Le canta el sapo,
le canta la rana,
le cantan los pajaritos
a esta flor de la mañana.

Aquí estoy porque he venido,
porque he venido aquí estoy.
Flor y Truco aquí les traigo
y si no les gusta me voy.
```

**Versos nuevos (base para que sigas en el mismo estilo):**

```
TRUCO:

Me lo dijo una gitana
a la sombra de un saúco:
que el querer se gana a besos
y las partidas a truco.

Mi abuelo no le temía
ni a la Luz Mala ni al cuco,
pero se ponía blanco
si le nombraban el truco.


FALTA ENVIDO:

Al pingo le falta pasto,
al perro, voz pa'l ladrido,
a usted le falta coraje
y a mí, nomás, falta envido.

Ya no me alcanza la vida
ni me alcanza lo vivido,
y lo único que me sobra
es justo pa' un falta envido.


FLOR:

En el patio de mi rancho
tengo un ceibo de color,
y en la punta de una rama
hoy me ha nacido una flor.

Mi morena me dio un beso
con perfume y con amor,
y en el ojal del chaleco
me prendió una linda flor.
```

**Antes de guardar cada frase nueva, revisala:**

1. ¿El canto está al final?
2. ¿Está integrado a la frase, sin fórmulas de anuncio? Si no, se descarta.
3. ¿Todos los versos tienen 8 sílabas métricas?
4. ¿Rima de verdad y se lee de corrido en voz alta?
5. ¿El remate tiene gracia, doble sentido o picardía?

- Al cantar, la frase aparece en un globo sobre el jugador, verso por verso, con la palabra del canto resaltada. Opcionalmente se lee en voz alta (Web Speech API, voz en español rioplatense si existe).
- Cada jugador puede elegir en su perfil su frase favorita por canto, o dejarla "al azar".

## 13. Extras que quiero (y agregá más si se te ocurren buenas ideas)

- **Sistema de SEÑAS** (clave en el truco uruguayo): en 2v2 y 3v3 podés hacerle señas a tu compañero con un botón por seña. Tu compañero las ve como una animación sutil del avatar. Los rivales tienen una pequeña probabilidad de "pescarla" y se les muestra. Las señas están en `/public/senas.json` (editable) y se explican en la pestaña Reglas. Estas son las cartas que llevan seña; los gestos son **provisorios hasta que yo los confirme**:

| Carta | Gesto (provisorio) |
|---|---|
| Dos de la muestra | Levantar las cejas |
| Cuatro de la muestra | Torcer la boca hacia un costado |
| Cinco de la muestra | Entrecerrar los ojos |
| Perico (11 de la muestra) | Abrir bien los ojos |
| Perica (10 de la muestra) | Guiñar un ojo |
| Matas de arriba (1 de espadas, 1 de bastos) | Apretar los labios hacia adentro |
| Matas de abajo (7 de espadas, 7 de oros) | Mover la boca hacia el otro costado |
| Tres (cualquiera) | Morderse el labio inferior |
| Dos (no de la muestra) | Tirar un beso |
| Uno (los que no son matas) | Un bostezo rápido |
- **Logros** ("Ganaste con 4 de copas", "Contraflor al resto ganada", "10 victorias seguidas", etc.) que dan Patacones.
- **Recompensa diaria** y racha de días.
- **Repetición** de la última mano y **estadísticas** personales.
- **Modo espectador** en salas privadas.
- **Tutorial interactivo** para quien no sabe jugar, con un bot que explica.
- **Accesibilidad:** modo daltónico para los palos, tamaño de texto, reducir movimiento.
- **Responsive:** jugable en celular vertical y horizontal.
- **Anti-abandono:** penalización de ELO y espera para volver a ranked si abandonás.

## 14. Plan de trabajo por fases

1. Setup del proyecto, PWA, GitHub Actions y deploy de un "hola mundo" a GitHub Pages.
2. Motor de reglas completo + tests.
3. Mesa 3D + partida 1v1 contra bot jugable de punta a punta.
4. Bots en 3 dificultades + 2v2 y 3v3 contra bots + temporizador.
5. Frases (JSON), globos de diálogo, voz, sonido y ambiente completo.
6. Supabase: auth, tablas, RLS y migraciones. **Guiame paso a paso para crear el proyecto y pegar las claves.**
7. Multiplayer online: salas privadas y después ranked con matchmaking.
8. ELO en el servidor + ranking + perfiles.
9. Tienda, Patacones, barra de tragos, señas y logros.
10. Pulido, rendimiento en celular, accesibilidad y un README completo (cómo correrlo, cómo editar frases y señas, cómo deployar).

Al final de cada fase: corré los tests, hacé el build y confirmá que el deploy funciona.

## 15. Criterios de aceptación

- Entro al link de GitHub Pages desde la compu o el celular y juego sin instalar nada.
- Lo puedo instalar como app desde el navegador.
- Puedo jugar contra bots sin internet.
- La pestaña Reglas muestra todo el reglamento de la sección 3, con buscador, señas y versos.
- El motor pasa todos los tests de la sección 3.10.
- Puedo jugar online con amigos por link, en salas públicas y en ranked con desconocidos.
- Al crear una partida privada o pública elijo a cuántos puntos se juega y las reglas.
- Puedo ajustar cada volumen por separado desde Opciones, también en medio de la partida.
- El ELO sube y baja según la fórmula, calculado en el servidor.
- Edito `public/frases.json`, hago push y las frases cambian en el juego.
- Nadie puede ver las cartas de otro inspeccionando la red.
