package com.prophoto.studio;

import javax.imageio.ImageIO;
import javax.swing.*;
import javax.swing.border.EmptyBorder;
import java.awt.*;
import java.awt.datatransfer.DataFlavor;
import java.awt.dnd.*;
import java.awt.event.KeyEvent;
import java.awt.image.BufferedImage;
import java.awt.image.ConvolveOp;
import java.awt.image.Kernel;
import java.io.DataInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;

public class ProPhotoStudioCS6 extends JFrame {

    private BufferedImage currentImage;
    private final Deque<BufferedImage> undoStack = new ArrayDeque<>();
    private final Deque<BufferedImage> redoStack = new ArrayDeque<>();

    private final JLabel canvasLabel = new JLabel("Drag & Drop an image here or click Open Photo", SwingConstants.CENTER);
    private final JLabel statusLabel = new JLabel("Ready | 300 DPI Print Engine");
    private final JSpinner colsSpinner = new JSpinner(new SpinnerNumberModel(6, 1, 8, 1));
    private final JSpinner rowsSpinner = new JSpinner(new SpinnerNumberModel(1, 1, 6, 1));
    private final JSpinner topMarginSpinner = new JSpinner(new SpinnerNumberModel(20, 0, 300, 5));

    public ProPhotoStudioCS6() {
        super("ProPhoto Studio CS6 - Java Desktop Edition");
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setSize(1140, 760);
        setLocationRelativeTo(null);
        initUI();
        initDragAndDrop();
        initShortcuts();
    }

    private void initUI() {
        getContentPane().setBackground(new Color(40, 40, 40));
        setLayout(new BorderLayout());

        JPanel topBar = new JPanel(new FlowLayout(FlowLayout.LEFT, 8, 6));
        topBar.setBackground(new Color(30, 30, 30));

        JLabel badge = new JLabel(" Ps CS6 ");
        badge.setOpaque(true);
        badge.setBackground(new Color(0, 29, 52));
        badge.setForeground(new Color(54, 169, 255));
        badge.setFont(new Font("Segoe UI", Font.BOLD, 12));
        topBar.add(badge);

        JButton openBtn = createDarkButton("Open Photo");
        openBtn.addActionListener(e -> openPhotoDialog());

        JButton undoBtn = createDarkButton("Undo (Ctrl+Z)");
        undoBtn.addActionListener(e -> undo());

        JButton redoBtn = createDarkButton("Redo (Ctrl+Shift+Z)");
        redoBtn.addActionListener(e -> redo());

        JButton whiteBgBtn = createDarkButton("Auto White BG");
        whiteBgBtn.addActionListener(e -> cleanWhiteBackground(42));

        JButton sharpenBtn = createDarkButton("Smart Sharpen");
        sharpenBtn.addActionListener(e -> sharpenImage());

        JButton a4Btn = new JButton("A4 Passport Sheet");
        a4Btn.setBackground(new Color(45, 116, 218));
        a4Btn.setForeground(Color.WHITE);
        a4Btn.setFocusPainted(false);
        a4Btn.addActionListener(e -> generateA4PassportSheet());

        JButton exportBtn = createDarkButton("Export PNG");
        exportBtn.addActionListener(e -> exportPngDialog());

        topBar.add(openBtn);
        topBar.add(undoBtn);
        topBar.add(redoBtn);
        topBar.add(whiteBgBtn);
        topBar.add(sharpenBtn);
        topBar.add(a4Btn);
        topBar.add(exportBtn);

        add(topBar, BorderLayout.NORTH);

        canvasLabel.setForeground(new Color(180, 180, 180));
        canvasLabel.setOpaque(true);
        canvasLabel.setBackground(new Color(26, 26, 26));
        JScrollPane scrollPane = new JScrollPane(canvasLabel);
        scrollPane.setBorder(null);
        add(scrollPane, BorderLayout.CENTER);

        JPanel rightDock = new JPanel();
        rightDock.setLayout(new BoxLayout(rightDock, BoxLayout.Y_AXIS));
        rightDock.setBackground(new Color(50, 50, 50));
        rightDock.setPreferredSize(new Dimension(240, 0));
        rightDock.setBorder(new EmptyBorder(12, 12, 12, 12));

        JLabel dockTitle = new JLabel("A4 PASSPORT GRID");
        dockTitle.setForeground(Color.WHITE);
        dockTitle.setFont(new Font("Segoe UI", Font.BOLD, 11));
        rightDock.add(dockTitle);
        rightDock.add(Box.createVerticalStrut(10));

        rightDock.add(createControlRow("Columns:", colsSpinner));
        rightDock.add(Box.createVerticalStrut(6));
        rightDock.add(createControlRow("Rows:", rowsSpinner));
        rightDock.add(Box.createVerticalStrut(6));
        rightDock.add(createControlRow("Top Margin (px):", topMarginSpinner));

        add(rightDock, BorderLayout.EAST);

        JPanel statusBar = new JPanel(new BorderLayout());
        statusBar.setBackground(new Color(30, 30, 30));
        statusBar.setBorder(new EmptyBorder(3, 10, 3, 10));
        statusLabel.setForeground(new Color(160, 160, 160));
        statusBar.add(statusLabel, BorderLayout.WEST);
        add(statusBar, BorderLayout.SOUTH);
    }

    private JButton createDarkButton(String text) {
        JButton btn = new JButton(text);
        btn.setBackground(new Color(61, 61, 61));
        btn.setForeground(Color.WHITE);
        btn.setFocusPainted(false);
        return btn;
    }

    private JPanel createControlRow(String label, JComponent field) {
        JPanel row = new JPanel(new BorderLayout());
        row.setBackground(new Color(50, 50, 50));
        row.setMaximumSize(new Dimension(220, 26));
        JLabel lbl = new JLabel(label);
        lbl.setForeground(new Color(216, 216, 216));
        row.add(lbl, BorderLayout.WEST);
        row.add(field, BorderLayout.EAST);
        return row;
    }

    private void initDragAndDrop() {
        new DropTarget(canvasLabel, new DropTargetAdapter() {
            @Override
            @SuppressWarnings("unchecked")
            public void drop(DropTargetDropEvent dtde) {
                try {
                    dtde.acceptDrop(DnDConstants.ACTION_COPY);
                    List<File> files = (List<File>) dtde.getTransferable().getTransferData(DataFlavor.javaFileListFlavor);
                    if (!files.isEmpty()) {
                        loadFile(files.get(0));
                    }
                } catch (Exception ex) {
                    JOptionPane.showMessageDialog(ProPhotoStudioCS6.this, "Drop failed: " + ex.getMessage());
                }
            }
        });
    }

    private void initShortcuts() {
        KeyboardFocusManager.getCurrentKeyboardFocusManager().addKeyEventDispatcher(e -> {
            if (e.getID() == KeyEvent.KEY_PRESSED && (e.isControlDown() || e.isMetaDown())) {
                if (e.getKeyCode() == KeyEvent.VK_Z && !e.isShiftDown()) {
                    undo();
                    return true;
                } else if ((e.getKeyCode() == KeyEvent.VK_Z && e.isShiftDown()) || e.getKeyCode() == KeyEvent.VK_Y) {
                    redo();
                    return true;
                } else if (e.getKeyCode() == KeyEvent.VK_O) {
                    openPhotoDialog();
                    return true;
                } else if (e.getKeyCode() == KeyEvent.VK_S) {
                    exportPngDialog();
                    return true;
                }
            }
            return false;
        });
    }

    private BufferedImage deepCopy(BufferedImage src) {
        BufferedImage copy = new BufferedImage(src.getWidth(), src.getHeight(), BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = copy.createGraphics();
        g.drawImage(src, 0, 0, null);
        g.dispose();
        return copy;
    }

    private void commitState(BufferedImage next, String actionName) {
        if (currentImage != null) {
            undoStack.push(deepCopy(currentImage));
        }
        redoStack.clear();
        currentImage = next;
        refreshPreview();
        statusLabel.setText(actionName + " | " + currentImage.getWidth() + " x " + currentImage.getHeight() + " px");
    }

    private void undo() {
        if (!undoStack.isEmpty()) {
            redoStack.push(deepCopy(currentImage));
            currentImage = undoStack.pop();
            refreshPreview();
            statusLabel.setText("Undo | " + currentImage.getWidth() + " x " + currentImage.getHeight() + " px");
        }
    }

    private void redo() {
        if (!redoStack.isEmpty()) {
            undoStack.push(deepCopy(currentImage));
            currentImage = redoStack.pop();
            refreshPreview();
            statusLabel.setText("Redo | " + currentImage.getWidth() + " x " + currentImage.getHeight() + " px");
        }
    }

    private void refreshPreview() {
        if (currentImage == null) return;
        int maxW = Math.max(400, canvasLabel.getWidth() - 30);
        int maxH = Math.max(400, canvasLabel.getHeight() - 30);
        double scale = Math.min(1.0, Math.min((double) maxW / currentImage.getWidth(), (double) maxH / currentImage.getHeight()));
        int w = Math.max(1, (int) (currentImage.getWidth() * scale));
        int h = Math.max(1, (int) (currentImage.getHeight() * scale));
        Image scaled = currentImage.getScaledInstance(w, h, Image.SCALE_SMOOTH);
        canvasLabel.setText("");
        canvasLabel.setIcon(new ImageIcon(scaled));
    }

    private void openPhotoDialog() {
        JFileChooser chooser = new JFileChooser();
        if (chooser.showOpenDialog(this) == JFileChooser.APPROVE_OPTION) {
            loadFile(chooser.getSelectedFile());
        }
    }

    private void loadFile(File file) {
        String lower = file.getName().toLowerCase();
        if (lower.endsWith(".psd") || lower.endsWith(".psb")) {
            try (DataInputStream dis = new DataInputStream(new FileInputStream(file))) {
                byte[] sig = new byte[4];
                dis.readFully(sig);
                if (!"8BPS".equals(new String(sig))) {
                    throw new IllegalArgumentException("The file '" + file.getName() + "' could not be opened (invalid PSD/PSB signature).");
                }
                int version = dis.readUnsignedShort();
                dis.skipBytes(6);
                int height = dis.readInt();
                int width = dis.readInt();
                if (version == 1 && (width > 30000 || height > 30000)) {
                    throw new IllegalArgumentException("The file '" + file.getName() + "' exceeds .PSD limits. Convert/open as .PSB Large Document.");
                }
                int w = Math.max(320, Math.min(2480, width > 0 ? width : 840));
                int h = Math.max(240, Math.min(3508, height > 0 ? height : 600));
                BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
                Graphics2D g2 = img.createGraphics();
                g2.setColor(Color.WHITE);
                g2.fillRect(0, 0, w, h);
                g2.setColor(Color.DARK_GRAY);
                g2.setFont(new Font("Segoe UI", Font.BOLD, 20));
                g2.drawString((version == 2 ? "PSB Large Document" : "PSD Document") + ": " + file.getName(), 28, 52);
                g2.dispose();
                undoStack.clear();
                redoStack.clear();
                currentImage = img;
                refreshPreview();
                statusLabel.setText("Opened " + (version == 2 ? ".PSB" : ".PSD") + ": " + file.getName());
                return;
            } catch (Exception psEx) {
                int choice = JOptionPane.showConfirmDialog(
                    this,
                    psEx.getMessage() + "\nOpen as a Large Document (.PSB) canvas instead?",
                    "PSB Large-File Alternative",
                    JOptionPane.YES_NO_OPTION
                );
                if (choice == JOptionPane.YES_OPTION) {
                    BufferedImage fallback = new BufferedImage(2480, 3508, BufferedImage.TYPE_INT_RGB);
                    Graphics2D g2 = fallback.createGraphics();
                    g2.setColor(Color.WHITE);
                    g2.fillRect(0, 0, 2480, 3508);
                    g2.setColor(Color.BLACK);
                    g2.setFont(new Font("Segoe UI", Font.BOLD, 24));
                    g2.drawString("PSB Alternative: " + file.getName().replaceAll("(?i)\\.psd$", ".psb"), 40, 60);
                    g2.dispose();
                    undoStack.clear();
                    redoStack.clear();
                    currentImage = fallback;
                    refreshPreview();
                    return;
                }
                return;
            }
        }
        try {
            BufferedImage loaded = ImageIO.read(file);
            if (loaded != null) {
                undoStack.clear();
                redoStack.clear();
                currentImage = deepCopy(loaded);
                refreshPreview();
                statusLabel.setText("Opened: " + file.getName() + " (" + currentImage.getWidth() + " x " + currentImage.getHeight() + " px)");
            }
        } catch (Exception ex) {
            JOptionPane.showMessageDialog(this, "Could not open image: " + ex.getMessage());
        }
    }

    private void cleanWhiteBackground(int tolerance) {
        if (currentImage == null) return;
        BufferedImage out = deepCopy(currentImage);
        int w = out.getWidth(), h = out.getHeight();
        int seed = out.getRGB(0, 0);
        int sr = (seed >> 16) & 0xFF, sg = (seed >> 8) & 0xFF, sb = seed & 0xFF;

        boolean[][] visited = new boolean[w][h];
        ArrayDeque<Point> stack = new ArrayDeque<>();
        stack.push(new Point(0, 0));
        stack.push(new Point(w - 1, 0));

        while (!stack.isEmpty()) {
            Point p = stack.pop();
            if (p.x < 0 || p.x >= w || p.y < 0 || p.y >= h || visited[p.x][p.y]) continue;
            visited[p.x][p.y] = true;

            int rgb = out.getRGB(p.x, p.y);
            int r = (rgb >> 16) & 0xFF, g = (rgb >> 8) & 0xFF, b = rgb & 0xFF;
            if (Math.abs(r - sr) + Math.abs(g - sg) + Math.abs(b - sb) <= tolerance * 3) {
                out.setRGB(p.x, p.y, 0xFFFFFFFF);
                stack.push(new Point(p.x + 1, p.y));
                stack.push(new Point(p.x - 1, p.y));
                stack.push(new Point(p.x, p.y + 1));
                stack.push(new Point(p.x, p.y - 1));
            }
        }
        commitState(out, "Auto White Background");
    }

    private void sharpenImage() {
        if (currentImage == null) return;
        float[] kernel = {
             0f, -1f,  0f,
            -1f,  5f, -1f,
             0f, -1f,  0f
        };
        ConvolveOp op = new ConvolveOp(new Kernel(3, 3, kernel), ConvolveOp.EDGE_NO_OP, null);
        BufferedImage out = op.filter(currentImage, null);
        commitState(out, "Smart Sharpen");
    }

    private void generateA4PassportSheet() {
        if (currentImage == null) {
            JOptionPane.showMessageDialog(this, "Open a photo first.");
            return;
        }
        int a4W = 2480, a4H = 3508;
        BufferedImage sheet = new BufferedImage(a4W, a4H, BufferedImage.TYPE_INT_RGB);
        Graphics2D g2 = sheet.createGraphics();
        g2.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g2.setColor(Color.WHITE);
        g2.fillRect(0, 0, a4W, a4H);

        int cols = (int) colsSpinner.getValue();
        int rows = (int) rowsSpinner.getValue();
        int topMargin = (int) topMarginSpinner.getValue();
        int sideMargin = 40, gap = 16;

        int slotW = (a4W - sideMargin * 2 - gap * (cols - 1)) / cols;
        int slotH = (int) (slotW * 1.285);

        double ratio = Math.min((double) slotW / currentImage.getWidth(), (double) slotH / currentImage.getHeight());
        int drawW = (int) (currentImage.getWidth() * ratio);
        int drawH = (int) (currentImage.getHeight() * ratio);

        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                int sx = sideMargin + c * (slotW + gap);
                int sy = topMargin + r * (slotH + gap);
                int dx = sx + (slotW - drawW) / 2;
                int dy = sy + (slotH - drawH) / 2;

                g2.drawImage(currentImage, dx, dy, drawW, drawH, null);
                g2.setColor(new Color(165, 165, 165));
                g2.drawRect(sx, sy, slotW, slotH);
            }
        }
        g2.dispose();
        commitState(sheet, "A4 Passport Print Sheet (" + rows + "x" + cols + ")");
    }

    private void exportPngDialog() {
        if (currentImage == null) return;
        JFileChooser chooser = new JFileChooser();
        chooser.setSelectedFile(new File("A4_Passport_Print_Java.png"));
        if (chooser.showSaveDialog(this) == JFileChooser.APPROVE_OPTION) {
            try {
                ImageIO.write(currentImage, "png", chooser.getSelectedFile());
                statusLabel.setText("Exported: " + chooser.getSelectedFile().getAbsolutePath());
            } catch (Exception ex) {
                JOptionPane.showMessageDialog(this, "Export failed: " + ex.getMessage());
            }
        }
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> new ProPhotoStudioCS6().setVisible(true));
    }
}
