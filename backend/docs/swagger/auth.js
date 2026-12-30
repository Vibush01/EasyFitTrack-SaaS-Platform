// =============================================
// Auth Routes — JSDoc Swagger Annotations
// =============================================

/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new user
 *     description: Gym relationships, memberships, rosters and coaching clients are assigned by approved workflows.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [email, password, role]
 *             properties:
 *               name:
 *                 type: string
 *                 description: Required for trainer and member roles
 *                 example: John Doe
 *               email:
 *                 type: string
 *                 format: email
 *                 example: john@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: StrongPass123
 *               role:
 *                 type: string
 *                 enum: [gym, trainer, member]
 *                 example: member
 *               gymName:
 *                 type: string
 *                 description: Required for gym role
 *               address:
 *                 type: string
 *                 description: Required for gym role
 *               city:
 *                 type: string
 *                 description: Optional for gym role
 *               ownerName:
 *                 type: string
 *                 description: Required for gym role
 *               ownerEmail:
 *                 type: string
 *                 format: email
 *                 description: Required for gym role
 *               contact:
 *                 type: string
 *                 description: Required for trainer and member signup
 *               experienceYears:
 *                 type: integer
 *                 description: Required for trainer role
 *               experienceMonths:
 *                 type: integer
 *                 description: Required for trainer role
 *               photos:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Up to 5 photos (gym role only)
 *     responses:
 *       201:
 *         description: User registered successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Validation error or email already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login with credentials
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, role]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: john@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: StrongPass123
 *               role:
 *                 type: string
 *                 enum: [admin, gym, trainer, member]
 *                 example: member
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       401:
 *         description: Invalid credentials
 *       404:
 *         description: User not found
 */

/**
 * @swagger
 * /auth/profile:
 *   get:
 *     summary: Get current user profile
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile data
 *       404:
 *         description: User not found
 *   put:
 *     summary: Update profile (name, password, profile image)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               password:
 *                 type: string
 *                 format: password
 *               profileImage:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Profile updated
 *       404:
 *         description: User not found
 */
