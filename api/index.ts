import express from 'express';
import aiRoutes from '../server/aiRoutes';

const app = express();
app.use(express.json({ limit: '15mb' }));
app.use('/api', aiRoutes);
app.use('/', aiRoutes);

export default app;
