const express = require('express');
const path = require('path');
const fs = require('fs').promises;
const cors = require('cors');
const { error } = require('console');
const app = express();

app.use(cors());
app.use(express.json({limit: '50kb'}));

const DATA_FILE = path.join(__dirname, 'aprendizajes.md');

function formatEntryMarkdown({titulo, autor, fecha, texto, stack, tags}) {
    const stackLine = stack ? `Stack: ${stack}\n` : '';
    const tagsLine = tags && tags.length ? `Tags: ${tags.join(', ')}\n` : '';
    return `## ${titulo} - ${autor} - ${fecha}\n${stackLine}${tagsLine}${texto}\n\n---\n`;
}

function parseEntries(raw) {
    if (!raw || !raw.trim()) return [];
    const partes = raw.split('\n---\n').map(p => p.trim()).filter(Boolean);

    return partes.map(p=>{
        const lineas =p.split('\n');
        const cabecera = lineas[0] || '';      
        const match = cabecera.match(/^##\s*(.+)\s*-\s*(.+)\s*-\s*(.+)$/);
        let titulo = '', autor = '', fecha = '';
        
        if (match) {titulo = match[1].trim(); autor =match[2].trim(); fecha = match[3].trim();}
        let stack = '';
        let tags = [];
        let textoStartIndex = 1;

        for (let i = 1; i < lineas.length; i++) {
            const line = lineas[i];
            if (line.startsWith('Stack: ')){
                stack = line.replace('Stack:', '').trim();
            }else if (line.startsWith('Tags:')){
                tags = line.replace('Tags:', '').split(',').map(t => t.trim());
            }else{
                textoStartIndex = i;
                break;
            }
        }

        const texto = lineas.slice(textoStartIndex).join('\n').trim();
        return {titulo, autor, fecha, stack, tags, texto};
    });
}

// --- RUTAS (get)  /   ENTRADAS    /    JSON   ---

app.get('/api/entradas', async (req, res) => {
    try {
        const raw = await fs.readFile(DATA_FILE, 'utf8').catch(err => {
            if (err.code === 'ENOENT') return '';
            throw err;
        });

        let entradas = parseEntries (raw);

        const { stack, tag } = req.query;
        if (stack) {
            entradas = entradas.filter (e => e.stack?.toLowerCase().includes(stack.toLowerCase()));
        }
        if (tag) {
            entradas = entradas.filter (e=> e.tags?.map(t => t.toLowerCase()).includes(tag.toLowerCase()));
        }

        res.json(entradas);

    } catch (err){
    console.error('Error al leer las entradas:', err);
    res.status(500).json({ error: 'Error interno al leer las entradas.' });
    }
});

// --- RUTAS (post)  /   NUEVA ENTRADA    /    JSON   ---

app.post('/api/entradas', async (req, res) => {
    try {
        const {titulo, texto, autor, stack, tags} =req.body;

        if (!titulo || !texto){
            return res.status (400).json({ error: 'Los campos "titulo" y "texto" son obligatorios.' });
        }

        const fecha = new Date().toISOString().replace('T', ' ').slice(0, 16);
        const entradaMd = formatEntryMarkdown({ titulo, autor: autor || 'Anónimo', fecha, texto, stack, tags });

        await fs.appendFile(DATA_FILE, entradaMd, 'utf8');

        res.status(201).json({mensaje: 'Entrada añadida correctamente.'});
    } catch (err){
        console.error('Error al guardar la entrada:', err);
        res.status(500).json({error: 'Error interno al guardar la entrada.'});
    }
});

// Iniciar el servidor ----------

const PORT = process.env.PORT || 5000;
app.listen(PORT, ()=> console.log(`✅ Servidor corriendo en http://localhost:${PORT}`));