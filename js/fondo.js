/*
 * Fondo animado de la llamada final de la portada (WebGL, sin librerías).
 *
 * Dibuja franjas de luz, como el césped recién cortado de un campo, con los colores de Refyntra.
 *
 * Uso: activarFondo(document.getElementById('id-del-canvas'));
 *
 * - Solo se mueve mientras se ve en pantalla (así no gasta batería).
 * - Si el usuario prefiere menos movimiento, se dibuja una imagen fija.
 * - Si el navegador no tiene WebGL, se queda el degradado del CSS.
 */

var FONDO_VERTICES = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';

// Este programa lo ejecuta la tarjeta gráfica una vez por cada píxel
var FONDO_PIXELES = [
    'precision mediump float;',
    'uniform vec2 medida;',
    'uniform float tiempo;',
    'float azar(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    'void main() {',
    '    vec2 uv = gl_FragCoord.xy / medida;',
    '    float x = uv.x * max(medida.x / medida.y, 1.2);',
    // Las franjas van inclinadas y se ondulan despacio
    '    float onda = sin(uv.y * 2.2 + tiempo * 0.25) * 0.16 + sin(x * 1.3 - tiempo * 0.18) * 0.12;',
    '    float franja = fract((x + uv.y * 0.55 + onda) * 2.4);',
    '    float luz = smoothstep(0.0, 0.85, franja) * (1.0 - smoothstep(0.93, 1.0, franja));',
    // La luz viene de abajo a la derecha: a la izquierda queda oscuro para leer el texto
    '    float foco = smoothstep(1.15, 0.1, distance(uv, vec2(0.95 + sin(tiempo * 0.2) * 0.05, 0.1)));',
    '    vec3 noche = vec3(0.004, 0.031, 0.094);',
    '    vec3 coral = vec3(0.988, 0.329, 0.282);',
    '    vec3 lavanda = vec3(0.612, 0.612, 0.894);',
    '    vec3 tono = mix(coral, lavanda, smoothstep(0.45, 1.0, uv.y + onda));',
    '    vec3 color = mix(noche, tono, foco * foco * (0.18 + luz * 0.72));',
    '    color += (azar(gl_FragCoord.xy) - 0.5) * 0.05;',   // un poco de grano
    '    gl_FragColor = vec4(color, 1.0);',
    '}'
].join('\n');

function crearShader(gl, tipo, codigo) {
    var shader = gl.createShader(tipo);
    gl.shaderSource(shader, codigo);
    gl.compileShader(shader);
    return shader;
}

function activarFondo(canvas) {
    var gl = canvas.getContext('webgl');
    if (gl === null) {
        return;
    }
    var programa = gl.createProgram();
    gl.attachShader(programa, crearShader(gl, gl.VERTEX_SHADER, FONDO_VERTICES));
    gl.attachShader(programa, crearShader(gl, gl.FRAGMENT_SHADER, FONDO_PIXELES));
    gl.linkProgram(programa);
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) {
        canvas.hidden = true;
        return;
    }
    gl.useProgram(programa);

    // Un triángulo que tapa todo el canvas
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var posicion = gl.getAttribLocation(programa, 'p');
    gl.enableVertexAttribArray(posicion);
    gl.vertexAttribPointer(posicion, 2, gl.FLOAT, false, 0, 0);

    var huecoMedida = gl.getUniformLocation(programa, 'medida');
    var huecoTiempo = gl.getUniformLocation(programa, 'tiempo');
    var quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var visible = false;
    var pedido = null;

    function dibujar(milisegundos) {
        pedido = null;
        if (!canvas.isConnected) {
            window.removeEventListener('resize', pedirDibujo);   // hemos cambiado de pantalla
            return;
        }
        var ancho = canvas.clientWidth;
        var alto = canvas.clientHeight;
        if (canvas.width !== ancho || canvas.height !== alto) {
            canvas.width = ancho;
            canvas.height = alto;
            gl.viewport(0, 0, ancho, alto);
        }
        gl.uniform2f(huecoMedida, ancho, alto);
        gl.uniform1f(huecoTiempo, quieto ? 4 : milisegundos / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (visible && !quieto) {
            pedirDibujo();
        }
    }

    function pedirDibujo() {
        if (pedido === null) {
            pedido = requestAnimationFrame(dibujar);
        }
    }

    new IntersectionObserver(function (entradas) {
        visible = entradas[entradas.length - 1].isIntersecting;
        if (visible) {
            pedirDibujo();
        }
    }).observe(canvas);
    window.addEventListener('resize', pedirDibujo);
}
