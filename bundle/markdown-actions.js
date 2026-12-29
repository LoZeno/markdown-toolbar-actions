// markdown-toolbar-actions, MIT licence. Built from src by `npm run bundle`; do not edit. It defines the global `MarkdownActions`.
"use strict";
var MarkdownActions = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name2 in all)
      __defProp(target, name2, { get: all[name2], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    buttons: () => buttons,
    press: () => press,
    readEmphasis: () => readEmphasis
  });

  // node_modules/@lezer/common/dist/index.js
  var DefaultBufferLength = 1024;
  var nextPropID = 0;
  var Range = class {
    constructor(from, to) {
      this.from = from;
      this.to = to;
    }
  };
  var NodeProp = class {
    /**
    Create a new node prop type.
    */
    constructor(config = {}) {
      this.id = nextPropID++;
      this.perNode = !!config.perNode;
      this.deserialize = config.deserialize || (() => {
        throw new Error("This node type doesn't define a deserialize function");
      });
      this.combine = config.combine || null;
    }
    /**
    This is meant to be used with
    [`NodeSet.extend`](#common.NodeSet.extend) or
    [`LRParser.configure`](#lr.ParserConfig.props) to compute
    prop values for each node type in the set. Takes a [match
    object](#common.NodeType^match) or function that returns undefined
    if the node type doesn't get this prop, and the prop's value if
    it does.
    */
    add(match) {
      if (this.perNode)
        throw new RangeError("Can't add per-node props to node types");
      if (typeof match != "function")
        match = NodeType.match(match);
      return (type) => {
        let result = match(type);
        return result === void 0 ? null : [this, result];
      };
    }
  };
  NodeProp.closedBy = new NodeProp({ deserialize: (str) => str.split(" ") });
  NodeProp.openedBy = new NodeProp({ deserialize: (str) => str.split(" ") });
  NodeProp.group = new NodeProp({ deserialize: (str) => str.split(" ") });
  NodeProp.isolate = new NodeProp({ deserialize: (value) => {
    if (value && value != "rtl" && value != "ltr" && value != "auto")
      throw new RangeError("Invalid value for isolate: " + value);
    return value || "auto";
  } });
  NodeProp.contextHash = new NodeProp({ perNode: true });
  NodeProp.lookAhead = new NodeProp({ perNode: true });
  NodeProp.mounted = new NodeProp({ perNode: true });
  var MountedTree = class {
    constructor(tree, overlay, parser2, bracketed = false) {
      this.tree = tree;
      this.overlay = overlay;
      this.parser = parser2;
      this.bracketed = bracketed;
    }
    /**
    @internal
    */
    static get(tree) {
      return tree && tree.props && tree.props[NodeProp.mounted.id];
    }
  };
  var noProps = /* @__PURE__ */ Object.create(null);
  var NodeType = class _NodeType {
    /**
    @internal
    */
    constructor(name2, props, id, flags = 0) {
      this.name = name2;
      this.props = props;
      this.id = id;
      this.flags = flags;
    }
    /**
    Define a node type.
    */
    static define(spec) {
      let props = spec.props && spec.props.length ? /* @__PURE__ */ Object.create(null) : noProps;
      let flags = (spec.top ? 1 : 0) | (spec.skipped ? 2 : 0) | (spec.error ? 4 : 0) | (spec.name == null ? 8 : 0);
      let type = new _NodeType(spec.name || "", props, spec.id, flags);
      if (spec.props)
        for (let src of spec.props) {
          if (!Array.isArray(src))
            src = src(type);
          if (src) {
            if (src[0].perNode)
              throw new RangeError("Can't store a per-node prop on a node type");
            props[src[0].id] = src[1];
          }
        }
      return type;
    }
    /**
    Retrieves a node prop for this type. Will return `undefined` if
    the prop isn't present on this node.
    */
    prop(prop) {
      return this.props[prop.id];
    }
    /**
    True when this is the top node of a grammar.
    */
    get isTop() {
      return (this.flags & 1) > 0;
    }
    /**
    True when this node is produced by a skip rule.
    */
    get isSkipped() {
      return (this.flags & 2) > 0;
    }
    /**
    Indicates whether this is an error node.
    */
    get isError() {
      return (this.flags & 4) > 0;
    }
    /**
    When true, this node type doesn't correspond to a user-declared
    named node, for example because it is used to cache repetition.
    */
    get isAnonymous() {
      return (this.flags & 8) > 0;
    }
    /**
    Returns true when this node's name or one of its
    [groups](#common.NodeProp^group) matches the given string.
    */
    is(name2) {
      if (typeof name2 == "string") {
        if (this.name == name2)
          return true;
        let group = this.prop(NodeProp.group);
        return group ? group.indexOf(name2) > -1 : false;
      }
      return this.id == name2;
    }
    /**
    Create a function from node types to arbitrary values by
    specifying an object whose property names are node or
    [group](#common.NodeProp^group) names. Often useful with
    [`NodeProp.add`](#common.NodeProp.add). You can put multiple
    names, separated by spaces, in a single property name to map
    multiple node names to a single value.
    */
    static match(map) {
      let direct = /* @__PURE__ */ Object.create(null);
      for (let prop in map)
        for (let name2 of prop.split(" "))
          direct[name2] = map[prop];
      return (node) => {
        for (let groups = node.prop(NodeProp.group), i = -1; i < (groups ? groups.length : 0); i++) {
          let found = direct[i < 0 ? node.name : groups[i]];
          if (found)
            return found;
        }
      };
    }
  };
  NodeType.none = new NodeType(
    "",
    /* @__PURE__ */ Object.create(null),
    0,
    8
    /* NodeFlag.Anonymous */
  );
  var NodeSet = class _NodeSet {
    /**
    Create a set with the given types. The `id` property of each
    type should correspond to its position within the array.
    */
    constructor(types) {
      this.types = types;
      for (let i = 0; i < types.length; i++)
        if (types[i].id != i)
          throw new RangeError("Node type ids should correspond to array positions when creating a node set");
    }
    /**
    Create a copy of this set with some node properties added. The
    arguments to this method can be created with
    [`NodeProp.add`](#common.NodeProp.add).
    */
    extend(...props) {
      let newTypes = [];
      for (let type of this.types) {
        let newProps = null;
        for (let source of props) {
          let add = source(type);
          if (add) {
            if (!newProps)
              newProps = Object.assign({}, type.props);
            let value = add[1], prop = add[0];
            if (prop.combine && prop.id in newProps)
              value = prop.combine(newProps[prop.id], value);
            newProps[prop.id] = value;
          }
        }
        newTypes.push(newProps ? new NodeType(type.name, newProps, type.id, type.flags) : type);
      }
      return new _NodeSet(newTypes);
    }
  };
  var CachedNode = /* @__PURE__ */ new WeakMap();
  var CachedInnerNode = /* @__PURE__ */ new WeakMap();
  var IterMode;
  (function(IterMode2) {
    IterMode2[IterMode2["ExcludeBuffers"] = 1] = "ExcludeBuffers";
    IterMode2[IterMode2["IncludeAnonymous"] = 2] = "IncludeAnonymous";
    IterMode2[IterMode2["IgnoreMounts"] = 4] = "IgnoreMounts";
    IterMode2[IterMode2["IgnoreOverlays"] = 8] = "IgnoreOverlays";
    IterMode2[IterMode2["EnterBracketed"] = 16] = "EnterBracketed";
  })(IterMode || (IterMode = {}));
  var Tree = class _Tree {
    /**
    Construct a new tree. See also [`Tree.build`](#common.Tree^build).
    */
    constructor(type, children, positions, length, props) {
      this.type = type;
      this.children = children;
      this.positions = positions;
      this.length = length;
      this.props = null;
      if (props && props.length) {
        this.props = /* @__PURE__ */ Object.create(null);
        for (let [prop, value] of props)
          this.props[typeof prop == "number" ? prop : prop.id] = value;
      }
    }
    /**
    @internal
    */
    toString() {
      let mounted = MountedTree.get(this);
      if (mounted && !mounted.overlay)
        return mounted.tree.toString();
      let children = "";
      for (let ch of this.children) {
        let str = ch.toString();
        if (str) {
          if (children)
            children += ",";
          children += str;
        }
      }
      return !this.type.name ? children : (/\W/.test(this.type.name) && !this.type.isError ? JSON.stringify(this.type.name) : this.type.name) + (children.length ? "(" + children + ")" : "");
    }
    /**
    Get a [tree cursor](#common.TreeCursor) positioned at the top of
    the tree. Mode can be used to [control](#common.IterMode) which
    nodes the cursor visits.
    */
    cursor(mode = 0) {
      return new TreeCursor(this.topNode, mode);
    }
    /**
    Get a [tree cursor](#common.TreeCursor) pointing into this tree
    at the given position and side (see
    [`moveTo`](#common.TreeCursor.moveTo).
    */
    cursorAt(pos, side = 0, mode = 0) {
      let scope = CachedNode.get(this) || this.topNode;
      let cursor = new TreeCursor(scope);
      cursor.moveTo(pos, side);
      CachedNode.set(this, cursor._tree);
      return cursor;
    }
    /**
    Get a [syntax node](#common.SyntaxNode) object for the top of the
    tree.
    */
    get topNode() {
      return new TreeNode(this, 0, 0, null);
    }
    /**
    Get the [syntax node](#common.SyntaxNode) at the given position.
    If `side` is -1, this will move into nodes that end at the
    position. If 1, it'll move into nodes that start at the
    position. With 0, it'll only enter nodes that cover the position
    from both sides.
    
    Note that this will not enter
    [overlays](#common.MountedTree.overlay), and you often want
    [`resolveInner`](#common.Tree.resolveInner) instead.
    */
    resolve(pos, side = 0) {
      let node = resolveNode(CachedNode.get(this) || this.topNode, pos, side, false);
      CachedNode.set(this, node);
      return node;
    }
    /**
    Like [`resolve`](#common.Tree.resolve), but will enter
    [overlaid](#common.MountedTree.overlay) nodes, producing a syntax node
    pointing into the innermost overlaid tree at the given position
    (with parent links going through all parent structure, including
    the host trees).
    */
    resolveInner(pos, side = 0) {
      let node = resolveNode(CachedInnerNode.get(this) || this.topNode, pos, side, true);
      CachedInnerNode.set(this, node);
      return node;
    }
    /**
    In some situations, it can be useful to iterate through all
    nodes around a position, including those in overlays that don't
    directly cover the position. This method gives you an iterator
    that will produce all nodes, from small to big, around the given
    position.
    */
    resolveStack(pos, side = 0) {
      return stackIterator(this, pos, side);
    }
    /**
    Iterate over the tree and its children, calling `enter` for any
    node that touches the `from`/`to` region (if given) before
    running over such a node's children, and `leave` (if given) when
    leaving the node. When `enter` returns `false`, that node will
    not have its children iterated over (or `leave` called).
    */
    iterate(spec) {
      let { enter, leave, from = 0, to = this.length } = spec;
      let mode = spec.mode || 0, anon = (mode & IterMode.IncludeAnonymous) > 0;
      for (let c = this.cursor(mode | IterMode.IncludeAnonymous); ; ) {
        let entered = false;
        if (c.from <= to && c.to >= from && (!anon && c.type.isAnonymous || enter(c) !== false)) {
          if (c.firstChild())
            continue;
          entered = true;
        }
        for (; ; ) {
          if (entered && leave && (anon || !c.type.isAnonymous))
            leave(c);
          if (c.nextSibling())
            break;
          if (!c.parent())
            return;
          entered = true;
        }
      }
    }
    /**
    Get the value of the given [node prop](#common.NodeProp) for this
    node. Works with both per-node and per-type props.
    */
    prop(prop) {
      return !prop.perNode ? this.type.prop(prop) : this.props ? this.props[prop.id] : void 0;
    }
    /**
    Returns the node's [per-node props](#common.NodeProp.perNode) in a
    format that can be passed to the [`Tree`](#common.Tree)
    constructor.
    */
    get propValues() {
      let result = [];
      if (this.props)
        for (let id in this.props)
          result.push([+id, this.props[id]]);
      return result;
    }
    /**
    Balance the direct children of this tree, producing a copy of
    which may have children grouped into subtrees with type
    [`NodeType.none`](#common.NodeType^none).
    */
    balance(config = {}) {
      return this.children.length <= 8 ? this : balanceRange(NodeType.none, this.children, this.positions, 0, this.children.length, 0, this.length, (children, positions, length) => new _Tree(this.type, children, positions, length, this.propValues), config.makeTree || ((children, positions, length) => new _Tree(NodeType.none, children, positions, length)));
    }
    /**
    Build a tree from a postfix-ordered buffer of node information,
    or a cursor over such a buffer.
    */
    static build(data) {
      return buildTree(data);
    }
  };
  Tree.empty = new Tree(NodeType.none, [], [], 0);
  var FlatBufferCursor = class _FlatBufferCursor {
    constructor(buffer, index) {
      this.buffer = buffer;
      this.index = index;
    }
    get id() {
      return this.buffer[this.index - 4];
    }
    get start() {
      return this.buffer[this.index - 3];
    }
    get end() {
      return this.buffer[this.index - 2];
    }
    get size() {
      return this.buffer[this.index - 1];
    }
    get pos() {
      return this.index;
    }
    next() {
      this.index -= 4;
    }
    fork() {
      return new _FlatBufferCursor(this.buffer, this.index);
    }
  };
  var TreeBuffer = class _TreeBuffer {
    /**
    Create a tree buffer.
    */
    constructor(buffer, length, set) {
      this.buffer = buffer;
      this.length = length;
      this.set = set;
    }
    /**
    @internal
    */
    get type() {
      return NodeType.none;
    }
    /**
    @internal
    */
    toString() {
      let result = [];
      for (let index = 0; index < this.buffer.length; ) {
        result.push(this.childString(index));
        index = this.buffer[index + 3];
      }
      return result.join(",");
    }
    /**
    @internal
    */
    childString(index) {
      let id = this.buffer[index], endIndex = this.buffer[index + 3];
      let type = this.set.types[id], result = type.name;
      if (/\W/.test(result) && !type.isError)
        result = JSON.stringify(result);
      index += 4;
      if (endIndex == index)
        return result;
      let children = [];
      while (index < endIndex) {
        children.push(this.childString(index));
        index = this.buffer[index + 3];
      }
      return result + "(" + children.join(",") + ")";
    }
    /**
    @internal
    */
    findChild(startIndex, endIndex, dir, pos, side) {
      let { buffer } = this, pick = -1;
      for (let i = startIndex; i != endIndex; i = buffer[i + 3]) {
        if (checkSide(side, pos, buffer[i + 1], buffer[i + 2])) {
          pick = i;
          if (dir > 0)
            break;
        }
      }
      return pick;
    }
    /**
    @internal
    */
    slice(startI, endI, from) {
      let b = this.buffer;
      let copy = new Uint16Array(endI - startI), len = 0;
      for (let i = startI, j = 0; i < endI; ) {
        copy[j++] = b[i++];
        copy[j++] = b[i++] - from;
        let to = copy[j++] = b[i++] - from;
        copy[j++] = b[i++] - startI;
        len = Math.max(len, to);
      }
      return new _TreeBuffer(copy, len, this.set);
    }
  };
  function checkSide(side, pos, from, to) {
    switch (side) {
      case -2:
        return from < pos;
      case -1:
        return to >= pos && from < pos;
      case 0:
        return from < pos && to > pos;
      case 1:
        return from <= pos && to > pos;
      case 2:
        return to > pos;
      case 4:
        return true;
    }
  }
  function resolveNode(node, pos, side, overlays) {
    var _a;
    while (node.from == node.to || (side < 1 ? node.from >= pos : node.from > pos) || (side > -1 ? node.to <= pos : node.to < pos)) {
      let parent = !overlays && node instanceof TreeNode && node.index < 0 ? null : node.parent;
      if (!parent)
        return node;
      node = parent;
    }
    let mode = overlays ? 0 : IterMode.IgnoreOverlays;
    if (overlays)
      for (let scan = node, parent = scan.parent; parent; scan = parent, parent = scan.parent) {
        if (scan instanceof TreeNode && scan.index < 0 && ((_a = parent.enter(pos, side, mode)) === null || _a === void 0 ? void 0 : _a.from) != scan.from)
          node = parent;
      }
    for (; ; ) {
      let inner = node.enter(pos, side, mode);
      if (!inner)
        return node;
      node = inner;
    }
  }
  var BaseNode = class {
    cursor(mode = 0) {
      return new TreeCursor(this, mode);
    }
    getChild(type, before = null, after = null) {
      let r = getChildren(this, type, before, after);
      return r.length ? r[0] : null;
    }
    getChildren(type, before = null, after = null) {
      return getChildren(this, type, before, after);
    }
    resolve(pos, side = 0) {
      return resolveNode(this, pos, side, false);
    }
    resolveInner(pos, side = 0) {
      return resolveNode(this, pos, side, true);
    }
    matchContext(context) {
      return matchNodeContext(this.parent, context);
    }
    enterUnfinishedNodesBefore(pos) {
      let scan = this.childBefore(pos), node = this;
      while (scan) {
        let last = scan.lastChild;
        if (!last || last.to != scan.to)
          break;
        if (last.type.isError && last.from == last.to) {
          node = scan;
          scan = last.prevSibling;
        } else {
          scan = last;
        }
      }
      return node;
    }
    get node() {
      return this;
    }
    get next() {
      return this.parent;
    }
  };
  var TreeNode = class _TreeNode extends BaseNode {
    constructor(_tree, from, index, _parent) {
      super();
      this._tree = _tree;
      this.from = from;
      this.index = index;
      this._parent = _parent;
    }
    get type() {
      return this._tree.type;
    }
    get name() {
      return this._tree.type.name;
    }
    get to() {
      return this.from + this._tree.length;
    }
    nextChild(i, dir, pos, side, mode = 0) {
      for (let parent = this; ; ) {
        for (let { children, positions } = parent._tree, e = dir > 0 ? children.length : -1; i != e; i += dir) {
          let next = children[i], start = positions[i] + parent.from, mounted;
          if (!(mode & IterMode.EnterBracketed && next instanceof Tree && (mounted = MountedTree.get(next)) && !mounted.overlay && mounted.bracketed && pos >= start && pos <= start + next.length) && !checkSide(side, pos, start, start + next.length))
            continue;
          if (next instanceof TreeBuffer) {
            if (mode & IterMode.ExcludeBuffers)
              continue;
            let index = next.findChild(0, next.buffer.length, dir, pos - start, side);
            if (index > -1)
              return new BufferNode(new BufferContext(parent, next, i, start), null, index);
          } else if (mode & IterMode.IncludeAnonymous || (!next.type.isAnonymous || hasChild(next))) {
            let mounted2;
            if (!(mode & IterMode.IgnoreMounts) && (mounted2 = MountedTree.get(next)) && !mounted2.overlay)
              return new _TreeNode(mounted2.tree, start, i, parent);
            let inner = new _TreeNode(next, start, i, parent);
            return mode & IterMode.IncludeAnonymous || !inner.type.isAnonymous ? inner : inner.nextChild(dir < 0 ? next.children.length - 1 : 0, dir, pos, side, mode);
          }
        }
        if (mode & IterMode.IncludeAnonymous || !parent.type.isAnonymous)
          return null;
        if (parent.index >= 0)
          i = parent.index + dir;
        else
          i = dir < 0 ? -1 : parent._parent._tree.children.length;
        parent = parent._parent;
        if (!parent)
          return null;
      }
    }
    get firstChild() {
      return this.nextChild(
        0,
        1,
        0,
        4
        /* Side.DontCare */
      );
    }
    get lastChild() {
      return this.nextChild(
        this._tree.children.length - 1,
        -1,
        0,
        4
        /* Side.DontCare */
      );
    }
    childAfter(pos) {
      return this.nextChild(
        0,
        1,
        pos,
        2
        /* Side.After */
      );
    }
    childBefore(pos) {
      return this.nextChild(
        this._tree.children.length - 1,
        -1,
        pos,
        -2
        /* Side.Before */
      );
    }
    prop(prop) {
      return this._tree.prop(prop);
    }
    enter(pos, side, mode = 0) {
      let mounted;
      if (!(mode & IterMode.IgnoreOverlays) && (mounted = MountedTree.get(this._tree)) && mounted.overlay) {
        let rPos = pos - this.from, enterBracketed = mode & IterMode.EnterBracketed && mounted.bracketed;
        for (let { from, to } of mounted.overlay) {
          if ((side > 0 || enterBracketed ? from <= rPos : from < rPos) && (side < 0 || enterBracketed ? to >= rPos : to > rPos))
            return new _TreeNode(mounted.tree, mounted.overlay[0].from + this.from, -1, this);
        }
      }
      return this.nextChild(0, 1, pos, side, mode);
    }
    nextSignificantParent() {
      let val = this;
      while (val.type.isAnonymous && val._parent)
        val = val._parent;
      return val;
    }
    get parent() {
      return this._parent ? this._parent.nextSignificantParent() : null;
    }
    get nextSibling() {
      return this._parent && this.index >= 0 ? this._parent.nextChild(
        this.index + 1,
        1,
        0,
        4
        /* Side.DontCare */
      ) : null;
    }
    get prevSibling() {
      return this._parent && this.index >= 0 ? this._parent.nextChild(
        this.index - 1,
        -1,
        0,
        4
        /* Side.DontCare */
      ) : null;
    }
    get tree() {
      return this._tree;
    }
    toTree() {
      return this._tree;
    }
    /**
    @internal
    */
    toString() {
      return this._tree.toString();
    }
  };
  function getChildren(node, type, before, after) {
    let cur = node.cursor(), result = [];
    if (!cur.firstChild())
      return result;
    if (before != null)
      for (let found = false; !found; ) {
        found = cur.type.is(before);
        if (!cur.nextSibling())
          return result;
      }
    for (; ; ) {
      if (after != null && cur.type.is(after))
        return result;
      if (cur.type.is(type))
        result.push(cur.node);
      if (!cur.nextSibling())
        return after == null ? result : [];
    }
  }
  function matchNodeContext(node, context, i = context.length - 1) {
    for (let p = node; i >= 0; p = p.parent) {
      if (!p)
        return false;
      if (!p.type.isAnonymous) {
        if (context[i] && context[i] != p.name)
          return false;
        i--;
      }
    }
    return true;
  }
  var BufferContext = class {
    constructor(parent, buffer, index, start) {
      this.parent = parent;
      this.buffer = buffer;
      this.index = index;
      this.start = start;
    }
  };
  var BufferNode = class _BufferNode extends BaseNode {
    get name() {
      return this.type.name;
    }
    get from() {
      return this.context.start + this.context.buffer.buffer[this.index + 1];
    }
    get to() {
      return this.context.start + this.context.buffer.buffer[this.index + 2];
    }
    constructor(context, _parent, index) {
      super();
      this.context = context;
      this._parent = _parent;
      this.index = index;
      this.type = context.buffer.set.types[context.buffer.buffer[index]];
    }
    child(dir, pos, side) {
      let { buffer } = this.context;
      let index = buffer.findChild(this.index + 4, buffer.buffer[this.index + 3], dir, pos - this.context.start, side);
      return index < 0 ? null : new _BufferNode(this.context, this, index);
    }
    get firstChild() {
      return this.child(
        1,
        0,
        4
        /* Side.DontCare */
      );
    }
    get lastChild() {
      return this.child(
        -1,
        0,
        4
        /* Side.DontCare */
      );
    }
    childAfter(pos) {
      return this.child(
        1,
        pos,
        2
        /* Side.After */
      );
    }
    childBefore(pos) {
      return this.child(
        -1,
        pos,
        -2
        /* Side.Before */
      );
    }
    prop(prop) {
      return this.type.prop(prop);
    }
    enter(pos, side, mode = 0) {
      if (mode & IterMode.ExcludeBuffers)
        return null;
      let { buffer } = this.context;
      let index = buffer.findChild(this.index + 4, buffer.buffer[this.index + 3], side > 0 ? 1 : -1, pos - this.context.start, side);
      return index < 0 ? null : new _BufferNode(this.context, this, index);
    }
    get parent() {
      return this._parent || this.context.parent.nextSignificantParent();
    }
    externalSibling(dir) {
      return this._parent ? null : this.context.parent.nextChild(
        this.context.index + dir,
        dir,
        0,
        4
        /* Side.DontCare */
      );
    }
    get nextSibling() {
      let { buffer } = this.context;
      let after = buffer.buffer[this.index + 3];
      if (after < (this._parent ? buffer.buffer[this._parent.index + 3] : buffer.buffer.length))
        return new _BufferNode(this.context, this._parent, after);
      return this.externalSibling(1);
    }
    get prevSibling() {
      let { buffer } = this.context;
      let parentStart = this._parent ? this._parent.index + 4 : 0;
      if (this.index == parentStart)
        return this.externalSibling(-1);
      return new _BufferNode(this.context, this._parent, buffer.findChild(
        parentStart,
        this.index,
        -1,
        0,
        4
        /* Side.DontCare */
      ));
    }
    get tree() {
      return null;
    }
    toTree() {
      let children = [], positions = [];
      let { buffer } = this.context;
      let startI = this.index + 4, endI = buffer.buffer[this.index + 3];
      if (endI > startI) {
        let from = buffer.buffer[this.index + 1];
        children.push(buffer.slice(startI, endI, from));
        positions.push(0);
      }
      return new Tree(this.type, children, positions, this.to - this.from);
    }
    /**
    @internal
    */
    toString() {
      return this.context.buffer.childString(this.index);
    }
  };
  function iterStack(heads) {
    if (!heads.length)
      return null;
    let pick = 0, picked = heads[0];
    for (let i = 1; i < heads.length; i++) {
      let node = heads[i];
      if (node.from > picked.from || node.to < picked.to) {
        picked = node;
        pick = i;
      }
    }
    let next = picked instanceof TreeNode && picked.index < 0 ? null : picked.parent;
    let newHeads = heads.slice();
    if (next)
      newHeads[pick] = next;
    else
      newHeads.splice(pick, 1);
    return new StackIterator(newHeads, picked);
  }
  var StackIterator = class {
    constructor(heads, node) {
      this.heads = heads;
      this.node = node;
    }
    get next() {
      return iterStack(this.heads);
    }
  };
  function stackIterator(tree, pos, side) {
    let inner = tree.resolveInner(pos, side), layers = null;
    for (let scan = inner instanceof TreeNode ? inner : inner.context.parent; scan; scan = scan.parent) {
      if (scan.index < 0) {
        let parent = scan.parent;
        (layers || (layers = [inner])).push(parent.resolve(pos, side));
        scan = parent;
      } else {
        let mount = MountedTree.get(scan.tree);
        if (mount && mount.overlay && mount.overlay[0].from <= pos && mount.overlay[mount.overlay.length - 1].to >= pos) {
          let root = new TreeNode(mount.tree, mount.overlay[0].from + scan.from, -1, scan);
          (layers || (layers = [inner])).push(resolveNode(root, pos, side, false));
        }
      }
    }
    return layers ? iterStack(layers) : inner;
  }
  var TreeCursor = class {
    /**
    Shorthand for `.type.name`.
    */
    get name() {
      return this.type.name;
    }
    /**
    @internal
    */
    constructor(node, mode = 0) {
      this.buffer = null;
      this.stack = [];
      this.index = 0;
      this.bufferNode = null;
      this.mode = mode & ~IterMode.EnterBracketed;
      if (node instanceof TreeNode) {
        this.yieldNode(node);
      } else {
        this._tree = node.context.parent;
        this.buffer = node.context;
        for (let n = node._parent; n; n = n._parent)
          this.stack.unshift(n.index);
        this.bufferNode = node;
        this.yieldBuf(node.index);
      }
    }
    yieldNode(node) {
      if (!node)
        return false;
      this._tree = node;
      this.type = node.type;
      this.from = node.from;
      this.to = node.to;
      return true;
    }
    yieldBuf(index, type) {
      this.index = index;
      let { start, buffer } = this.buffer;
      this.type = type || buffer.set.types[buffer.buffer[index]];
      this.from = start + buffer.buffer[index + 1];
      this.to = start + buffer.buffer[index + 2];
      return true;
    }
    /**
    @internal
    */
    yield(node) {
      if (!node)
        return false;
      if (node instanceof TreeNode) {
        this.buffer = null;
        return this.yieldNode(node);
      }
      this.buffer = node.context;
      return this.yieldBuf(node.index, node.type);
    }
    /**
    @internal
    */
    toString() {
      return this.buffer ? this.buffer.buffer.childString(this.index) : this._tree.toString();
    }
    /**
    @internal
    */
    enterChild(dir, pos, side) {
      if (!this.buffer)
        return this.yield(this._tree.nextChild(dir < 0 ? this._tree._tree.children.length - 1 : 0, dir, pos, side, this.mode));
      let { buffer } = this.buffer;
      let index = buffer.findChild(this.index + 4, buffer.buffer[this.index + 3], dir, pos - this.buffer.start, side);
      if (index < 0)
        return false;
      this.stack.push(this.index);
      return this.yieldBuf(index);
    }
    /**
    Move the cursor to this node's first child. When this returns
    false, the node has no child, and the cursor has not been moved.
    */
    firstChild() {
      return this.enterChild(
        1,
        0,
        4
        /* Side.DontCare */
      );
    }
    /**
    Move the cursor to this node's last child.
    */
    lastChild() {
      return this.enterChild(
        -1,
        0,
        4
        /* Side.DontCare */
      );
    }
    /**
    Move the cursor to the first child that ends after `pos`.
    */
    childAfter(pos) {
      return this.enterChild(
        1,
        pos,
        2
        /* Side.After */
      );
    }
    /**
    Move to the last child that starts before `pos`.
    */
    childBefore(pos) {
      return this.enterChild(
        -1,
        pos,
        -2
        /* Side.Before */
      );
    }
    /**
    Move the cursor to the child around `pos`. If side is -1 the
    child may end at that position, when 1 it may start there. This
    will also enter [overlaid](#common.MountedTree.overlay)
    [mounted](#common.NodeProp^mounted) trees unless `overlays` is
    set to false.
    */
    enter(pos, side, mode = this.mode) {
      if (!this.buffer)
        return this.yield(this._tree.enter(pos, side, mode));
      return mode & IterMode.ExcludeBuffers ? false : this.enterChild(1, pos, side);
    }
    /**
    Move to the node's parent node, if this isn't the top node.
    */
    parent() {
      if (!this.buffer)
        return this.yieldNode(this.mode & IterMode.IncludeAnonymous ? this._tree._parent : this._tree.parent);
      if (this.stack.length)
        return this.yieldBuf(this.stack.pop());
      let parent = this.mode & IterMode.IncludeAnonymous ? this.buffer.parent : this.buffer.parent.nextSignificantParent();
      this.buffer = null;
      return this.yieldNode(parent);
    }
    /**
    @internal
    */
    sibling(dir) {
      if (!this.buffer)
        return !this._tree._parent ? false : this.yield(this._tree.index < 0 ? null : this._tree._parent.nextChild(this._tree.index + dir, dir, 0, 4, this.mode));
      let { buffer } = this.buffer, d = this.stack.length - 1;
      if (dir < 0) {
        let parentStart = d < 0 ? 0 : this.stack[d] + 4;
        if (this.index != parentStart)
          return this.yieldBuf(buffer.findChild(
            parentStart,
            this.index,
            -1,
            0,
            4
            /* Side.DontCare */
          ));
      } else {
        let after = buffer.buffer[this.index + 3];
        if (after < (d < 0 ? buffer.buffer.length : buffer.buffer[this.stack[d] + 3]))
          return this.yieldBuf(after);
      }
      return d < 0 ? this.yield(this.buffer.parent.nextChild(this.buffer.index + dir, dir, 0, 4, this.mode)) : false;
    }
    /**
    Move to this node's next sibling, if any.
    */
    nextSibling() {
      return this.sibling(1);
    }
    /**
    Move to this node's previous sibling, if any.
    */
    prevSibling() {
      return this.sibling(-1);
    }
    atLastNode(dir) {
      let index, parent, { buffer } = this;
      if (buffer) {
        if (dir > 0) {
          if (this.index < buffer.buffer.buffer.length)
            return false;
        } else {
          for (let i = 0; i < this.index; i++)
            if (buffer.buffer.buffer[i + 3] < this.index)
              return false;
        }
        ({ index, parent } = buffer);
      } else {
        ({ index, _parent: parent } = this._tree);
      }
      for (; parent; { index, _parent: parent } = parent) {
        if (index > -1)
          for (let i = index + dir, e = dir < 0 ? -1 : parent._tree.children.length; i != e; i += dir) {
            let child = parent._tree.children[i];
            if (this.mode & IterMode.IncludeAnonymous || child instanceof TreeBuffer || !child.type.isAnonymous || hasChild(child))
              return false;
          }
      }
      return true;
    }
    move(dir, enter) {
      if (enter && this.enterChild(
        dir,
        0,
        4
        /* Side.DontCare */
      ))
        return true;
      for (; ; ) {
        if (this.sibling(dir))
          return true;
        if (this.atLastNode(dir) || !this.parent())
          return false;
      }
    }
    /**
    Move to the next node in a
    [pre-order](https://en.wikipedia.org/wiki/Tree_traversal#Pre-order,_NLR)
    traversal, going from a node to its first child or, if the
    current node is empty or `enter` is false, its next sibling or
    the next sibling of the first parent node that has one.
    */
    next(enter = true) {
      return this.move(1, enter);
    }
    /**
    Move to the next node in a last-to-first pre-order traversal. A
    node is followed by its last child or, if it has none, its
    previous sibling or the previous sibling of the first parent
    node that has one.
    */
    prev(enter = true) {
      return this.move(-1, enter);
    }
    /**
    Move the cursor to the innermost node that covers `pos`. If
    `side` is -1, it will enter nodes that end at `pos`. If it is 1,
    it will enter nodes that start at `pos`.
    */
    moveTo(pos, side = 0) {
      while (this.from == this.to || (side < 1 ? this.from >= pos : this.from > pos) || (side > -1 ? this.to <= pos : this.to < pos))
        if (!this.parent())
          break;
      while (this.enterChild(1, pos, side)) {
      }
      return this;
    }
    /**
    Get a [syntax node](#common.SyntaxNode) at the cursor's current
    position.
    */
    get node() {
      if (!this.buffer)
        return this._tree;
      let cache = this.bufferNode, result = null, depth = 0;
      if (cache && cache.context == this.buffer) {
        scan: for (let index = this.index, d = this.stack.length; d >= 0; ) {
          for (let c = cache; c; c = c._parent)
            if (c.index == index) {
              if (index == this.index)
                return c;
              result = c;
              depth = d + 1;
              break scan;
            }
          index = this.stack[--d];
        }
      }
      for (let i = depth; i < this.stack.length; i++)
        result = new BufferNode(this.buffer, result, this.stack[i]);
      return this.bufferNode = new BufferNode(this.buffer, result, this.index);
    }
    /**
    Get the [tree](#common.Tree) that represents the current node, if
    any. Will return null when the node is in a [tree
    buffer](#common.TreeBuffer).
    */
    get tree() {
      return this.buffer ? null : this._tree._tree;
    }
    /**
    Iterate over the current node and all its descendants, calling
    `enter` when entering a node and `leave`, if given, when leaving
    one. When `enter` returns `false`, any children of that node are
    skipped, and `leave` isn't called for it.
    */
    iterate(enter, leave) {
      for (let depth = 0; ; ) {
        let mustLeave = false;
        if (this.type.isAnonymous || enter(this) !== false) {
          if (this.firstChild()) {
            depth++;
            continue;
          }
          if (!this.type.isAnonymous)
            mustLeave = true;
        }
        for (; ; ) {
          if (mustLeave && leave)
            leave(this);
          mustLeave = this.type.isAnonymous;
          if (!depth)
            return;
          if (this.nextSibling())
            break;
          this.parent();
          depth--;
          mustLeave = true;
        }
      }
    }
    /**
    Test whether the current node matches a given context—a sequence
    of direct parent node names. Empty strings in the context array
    are treated as wildcards.
    */
    matchContext(context) {
      if (!this.buffer)
        return matchNodeContext(this.node.parent, context);
      let { buffer } = this.buffer, { types } = buffer.set;
      for (let i = context.length - 1, d = this.stack.length - 1; i >= 0; d--) {
        if (d < 0)
          return matchNodeContext(this._tree, context, i);
        let type = types[buffer.buffer[this.stack[d]]];
        if (!type.isAnonymous) {
          if (context[i] && context[i] != type.name)
            return false;
          i--;
        }
      }
      return true;
    }
  };
  function hasChild(tree) {
    return tree.children.some((ch) => ch instanceof TreeBuffer || !ch.type.isAnonymous || hasChild(ch));
  }
  function buildTree(data) {
    var _a;
    let { buffer, nodeSet, maxBufferLength = DefaultBufferLength, reused = [], minRepeatType = nodeSet.types.length } = data;
    let cursor = Array.isArray(buffer) ? new FlatBufferCursor(buffer, buffer.length) : buffer;
    let types = nodeSet.types;
    let contextHash = 0, lookAhead = 0;
    function takeNode(parentStart, minPos, children2, positions2, inRepeat, depth) {
      let { id, start, end, size } = cursor;
      if (size < 0) {
        cursor.next();
        if (size == -1) {
          let node2 = reused[id];
          children2.push(node2);
          positions2.push(start - parentStart);
          return;
        } else if (size == -3) {
          contextHash = id;
          return;
        } else if (size == -4) {
          lookAhead = id;
          return;
        } else {
          throw new RangeError(`Unrecognized record size: ${size}`);
        }
      }
      let type = types[id], node, buffer2;
      let startPos = start - parentStart;
      if (end - start <= maxBufferLength && (buffer2 = findBufferSize(cursor.pos - minPos, inRepeat))) {
        let data2 = new Uint16Array(buffer2.size - buffer2.skip);
        let endPos = cursor.pos - buffer2.size, index = data2.length;
        while (cursor.pos > endPos)
          index = copyToBuffer(buffer2.start, data2, index);
        node = new TreeBuffer(data2, end - buffer2.start, nodeSet);
        startPos = buffer2.start - parentStart;
      } else {
        let lookAheadAtStart = lookAhead, contextAtStart = contextHash;
        let endPos = cursor.pos - size;
        cursor.next();
        let localChildren = [], localPositions = [];
        let localInRepeat = id >= minRepeatType ? id : -1;
        let lastGroup = 0, lastEnd = end, groupLookAhead = lookAheadAtStart;
        while (cursor.pos > endPos) {
          if (localInRepeat >= 0 && cursor.id == localInRepeat && cursor.size >= 0) {
            if (cursor.end <= lastEnd - maxBufferLength) {
              makeRepeatLeaf(localChildren, localPositions, start, lastGroup, cursor.end, lastEnd, localInRepeat, groupLookAhead, contextHash);
              lastGroup = localChildren.length;
              lastEnd = cursor.end;
              groupLookAhead = lookAhead;
            }
            cursor.next();
          } else if (depth > 2500) {
            takeFlatNode(start, endPos, localChildren, localPositions);
          } else {
            if (localInRepeat >= 0 && cursor.size == -1 && reused[cursor.id].type == nodeSet.types[localInRepeat]) {
              if (lastGroup < localChildren.length)
                makeRepeatLeaf(localChildren, localPositions, start, lastGroup, cursor.end, lastEnd, localInRepeat, groupLookAhead, contextHash);
              lastGroup = localChildren.length + 1;
              lastEnd = cursor.start;
              groupLookAhead = lookAhead;
            }
            takeNode(start, endPos, localChildren, localPositions, localInRepeat, depth + 1);
          }
        }
        if (localInRepeat >= 0 && lastGroup > 0 && lastGroup < localChildren.length)
          makeRepeatLeaf(localChildren, localPositions, start, lastGroup, start, lastEnd, localInRepeat, groupLookAhead, contextHash);
        localChildren.reverse();
        localPositions.reverse();
        if (localInRepeat > -1 && lastGroup > 0) {
          let make = makeBalanced(type);
          node = balanceRange(type, localChildren, localPositions, 0, localChildren.length, 0, end - start, make, make);
        } else {
          node = makeTree(type, localChildren, localPositions, end - start, lookAheadAtStart - end, contextAtStart);
        }
      }
      children2.push(node);
      positions2.push(startPos);
    }
    function takeFlatNode(parentStart, minPos, children2, positions2) {
      let nodes = [];
      let nodeCount = 0, stopAt = -1;
      while (cursor.pos > minPos) {
        let { id, start, end, size } = cursor;
        if (size > 4) {
          cursor.next();
        } else if (stopAt > -1 && start < stopAt) {
          break;
        } else {
          if (stopAt < 0)
            stopAt = end - maxBufferLength;
          nodes.push(id, start, end);
          nodeCount++;
          cursor.next();
        }
      }
      if (nodeCount) {
        let buffer2 = new Uint16Array(nodeCount * 4);
        let start = nodes[nodes.length - 2];
        for (let i = nodes.length - 3, j = 0; i >= 0; i -= 3) {
          buffer2[j++] = nodes[i];
          buffer2[j++] = nodes[i + 1] - start;
          buffer2[j++] = nodes[i + 2] - start;
          buffer2[j++] = j;
        }
        children2.push(new TreeBuffer(buffer2, nodes[2] - start, nodeSet));
        positions2.push(start - parentStart);
      }
    }
    function makeBalanced(type) {
      return (children2, positions2, length2) => {
        var _a2;
        let lookAhead2 = 0, lastI = children2.length - 1, last, lookAheadProp;
        if (lastI >= 0 && (last = children2[lastI]) instanceof Tree) {
          if (!lastI && last.type == type && last.length == length2)
            return last;
          if (lookAheadProp = last.prop(NodeProp.lookAhead))
            lookAhead2 = positions2[lastI] + last.length + lookAheadProp - length2;
        }
        let contextHash2 = 0;
        for (let i = 0; i < children2.length; i++)
          if (children2[i] instanceof Tree) {
            contextHash2 = (_a2 = children2[i].prop(NodeProp.contextHash)) !== null && _a2 !== void 0 ? _a2 : 0;
            break;
          }
        return makeTree(type, children2, positions2, length2, lookAhead2, contextHash2);
      };
    }
    function makeRepeatLeaf(children2, positions2, base, i, from, to, type, lookAhead2, contextHash2) {
      let localChildren = [], localPositions = [];
      while (children2.length > i) {
        localChildren.push(children2.pop());
        localPositions.push(positions2.pop() + base - from);
      }
      children2.push(makeTree(nodeSet.types[type], localChildren, localPositions, to - from, lookAhead2 - to, contextHash2));
      positions2.push(from - base);
    }
    function makeTree(type, children2, positions2, length2, lookAhead2, contextHash2, props) {
      if (contextHash2) {
        let pair = [NodeProp.contextHash, contextHash2];
        props = props ? [pair].concat(props) : [pair];
      }
      if (lookAhead2 > 25) {
        let pair = [NodeProp.lookAhead, lookAhead2];
        props = props ? [pair].concat(props) : [pair];
      }
      return new Tree(type, children2, positions2, length2, props);
    }
    function findBufferSize(maxSize, inRepeat) {
      let fork = cursor.fork();
      let size = 0, start = 0, skip = 0, minStart = fork.end - maxBufferLength;
      let result = { size: 0, start: 0, skip: 0 };
      scan: for (let minPos = fork.pos - maxSize; fork.pos > minPos; ) {
        let nodeSize2 = fork.size;
        if (fork.id == inRepeat && nodeSize2 >= 0) {
          result.size = size;
          result.start = start;
          result.skip = skip;
          skip += 4;
          size += 4;
          fork.next();
          continue;
        }
        let startPos = fork.pos - nodeSize2;
        if (nodeSize2 < 0 || startPos < minPos || fork.start < minStart)
          break;
        let localSkipped = fork.id >= minRepeatType ? 4 : 0;
        let nodeStart = fork.start;
        fork.next();
        while (fork.pos > startPos) {
          if (fork.size < 0) {
            if (fork.size == -3 || fork.size == -4)
              localSkipped += 4;
            else
              break scan;
          } else if (fork.id >= minRepeatType) {
            localSkipped += 4;
          }
          fork.next();
        }
        start = nodeStart;
        size += nodeSize2;
        skip += localSkipped;
      }
      if (inRepeat < 0 || size == maxSize) {
        result.size = size;
        result.start = start;
        result.skip = skip;
      }
      return result.size > 4 ? result : void 0;
    }
    function copyToBuffer(bufferStart, buffer2, index) {
      let { id, start, end, size } = cursor;
      cursor.next();
      if (size >= 0 && id < minRepeatType) {
        let startIndex = index;
        if (size > 4) {
          let endPos = cursor.pos - (size - 4);
          while (cursor.pos > endPos)
            index = copyToBuffer(bufferStart, buffer2, index);
        }
        buffer2[--index] = startIndex;
        buffer2[--index] = end - bufferStart;
        buffer2[--index] = start - bufferStart;
        buffer2[--index] = id;
      } else if (size == -3) {
        contextHash = id;
      } else if (size == -4) {
        lookAhead = id;
      }
      return index;
    }
    let children = [], positions = [];
    while (cursor.pos > 0)
      takeNode(data.start || 0, data.bufferStart || 0, children, positions, -1, 0);
    let length = (_a = data.length) !== null && _a !== void 0 ? _a : children.length ? positions[0] + children[0].length : 0;
    return new Tree(types[data.topID], children.reverse(), positions.reverse(), length);
  }
  var nodeSizeCache = /* @__PURE__ */ new WeakMap();
  function nodeSize(balanceType, node) {
    if (!balanceType.isAnonymous || node instanceof TreeBuffer || node.type != balanceType)
      return 1;
    let size = nodeSizeCache.get(node);
    if (size == null) {
      size = 1;
      for (let child of node.children) {
        if (child.type != balanceType || !(child instanceof Tree)) {
          size = 1;
          break;
        }
        size += nodeSize(balanceType, child);
      }
      nodeSizeCache.set(node, size);
    }
    return size;
  }
  function balanceRange(balanceType, children, positions, from, to, start, length, mkTop, mkTree) {
    let total = 0;
    for (let i = from; i < to; i++)
      total += nodeSize(balanceType, children[i]);
    let maxChild = Math.ceil(
      total * 1.5 / 8
      /* Balance.BranchFactor */
    );
    let localChildren = [], localPositions = [];
    function divide(children2, positions2, from2, to2, offset) {
      for (let i = from2; i < to2; ) {
        let groupFrom = i, groupStart = positions2[i], groupSize = nodeSize(balanceType, children2[i]);
        i++;
        for (; i < to2; i++) {
          let nextSize = nodeSize(balanceType, children2[i]);
          if (groupSize + nextSize >= maxChild)
            break;
          groupSize += nextSize;
        }
        if (i == groupFrom + 1) {
          if (groupSize > maxChild) {
            let only = children2[groupFrom];
            divide(only.children, only.positions, 0, only.children.length, positions2[groupFrom] + offset);
            continue;
          }
          localChildren.push(children2[groupFrom]);
        } else {
          let length2 = positions2[i - 1] + children2[i - 1].length - groupStart;
          localChildren.push(balanceRange(balanceType, children2, positions2, groupFrom, i, groupStart, length2, null, mkTree));
        }
        localPositions.push(groupStart + offset - start);
      }
    }
    divide(children, positions, from, to, 0);
    return (mkTop || mkTree)(localChildren, localPositions, length);
  }
  var Parser = class {
    /**
    Start a parse, returning a [partial parse](#common.PartialParse)
    object. [`fragments`](#common.TreeFragment) can be passed in to
    make the parse incremental.
    
    By default, the entire input is parsed. You can pass `ranges`,
    which should be a sorted array of non-empty, non-overlapping
    ranges, to parse only those ranges. The tree returned in that
    case will start at `ranges[0].from`.
    */
    startParse(input, fragments, ranges) {
      if (typeof input == "string")
        input = new StringInput(input);
      ranges = !ranges ? [new Range(0, input.length)] : ranges.length ? ranges.map((r) => new Range(r.from, r.to)) : [new Range(0, 0)];
      return this.createParse(input, fragments || [], ranges);
    }
    /**
    Run a full parse, returning the resulting tree.
    */
    parse(input, fragments, ranges) {
      let parse = this.startParse(input, fragments, ranges);
      for (; ; ) {
        let done = parse.advance();
        if (done)
          return done;
      }
    }
  };
  var StringInput = class {
    constructor(string2) {
      this.string = string2;
    }
    get length() {
      return this.string.length;
    }
    chunk(from) {
      return this.string.slice(from);
    }
    get lineChunks() {
      return false;
    }
    read(from, to) {
      return this.string.slice(from, to);
    }
  };
  var stoppedInner = new NodeProp({ perNode: true });

  // node_modules/@lezer/highlight/dist/index.js
  var nextTagID = 0;
  var Tag = class _Tag {
    /**
    @internal
    */
    constructor(name2, set, base, modified) {
      this.name = name2;
      this.set = set;
      this.base = base;
      this.modified = modified;
      this.id = nextTagID++;
    }
    toString() {
      let { name: name2 } = this;
      for (let mod of this.modified)
        if (mod.name)
          name2 = `${mod.name}(${name2})`;
      return name2;
    }
    static define(nameOrParent, parent) {
      let name2 = typeof nameOrParent == "string" ? nameOrParent : "?";
      if (nameOrParent instanceof _Tag)
        parent = nameOrParent;
      if (parent === null || parent === void 0 ? void 0 : parent.base)
        throw new Error("Can not derive from a modified tag");
      let tag = new _Tag(name2, [], null, []);
      tag.set.push(tag);
      if (parent)
        for (let t2 of parent.set)
          tag.set.push(t2);
      return tag;
    }
    /**
    Define a tag _modifier_, which is a function that, given a tag,
    will return a tag that is a subtag of the original. Applying the
    same modifier to a twice tag will return the same value (`m1(t1)
    == m1(t1)`) and applying multiple modifiers will, regardless or
    order, produce the same tag (`m1(m2(t1)) == m2(m1(t1))`).
    
    When multiple modifiers are applied to a given base tag, each
    smaller set of modifiers is registered as a parent, so that for
    example `m1(m2(m3(t1)))` is a subtype of `m1(m2(t1))`,
    `m1(m3(t1)`, and so on.
    */
    static defineModifier(name2) {
      let mod = new Modifier(name2);
      return (tag) => {
        if (tag.modified.indexOf(mod) > -1)
          return tag;
        return Modifier.get(tag.base || tag, tag.modified.concat(mod).sort((a, b) => a.id - b.id));
      };
    }
  };
  var nextModifierID = 0;
  var Modifier = class _Modifier {
    constructor(name2) {
      this.name = name2;
      this.instances = [];
      this.id = nextModifierID++;
    }
    static get(base, mods) {
      if (!mods.length)
        return base;
      let exists = mods[0].instances.find((t2) => t2.base == base && sameArray(mods, t2.modified));
      if (exists)
        return exists;
      let set = [], tag = new Tag(base.name, set, base, mods);
      for (let m of mods)
        m.instances.push(tag);
      let configs = powerSet(mods);
      for (let parent of base.set)
        if (!parent.modified.length)
          for (let config of configs)
            set.push(_Modifier.get(parent, config));
      return tag;
    }
  };
  function sameArray(a, b) {
    return a.length == b.length && a.every((x, i) => x == b[i]);
  }
  function powerSet(array) {
    let sets = [[]];
    for (let i = 0; i < array.length; i++) {
      for (let j = 0, e = sets.length; j < e; j++) {
        sets.push(sets[j].concat(array[i]));
      }
    }
    return sets.sort((a, b) => b.length - a.length);
  }
  function styleTags(spec) {
    let byName = /* @__PURE__ */ Object.create(null);
    for (let prop in spec) {
      let tags2 = spec[prop];
      if (!Array.isArray(tags2))
        tags2 = [tags2];
      for (let part of prop.split(" "))
        if (part) {
          let pieces = [], mode = 2, rest = part;
          for (let pos = 0; ; ) {
            if (rest == "..." && pos > 0 && pos + 3 == part.length) {
              mode = 1;
              break;
            }
            let m = /^"(?:[^"\\]|\\.)*?"|[^\/!]+/.exec(rest);
            if (!m)
              throw new RangeError("Invalid path: " + part);
            pieces.push(m[0] == "*" ? "" : m[0][0] == '"' ? JSON.parse(m[0]) : m[0]);
            pos += m[0].length;
            if (pos == part.length)
              break;
            let next = part[pos++];
            if (pos == part.length && next == "!") {
              mode = 0;
              break;
            }
            if (next != "/")
              throw new RangeError("Invalid path: " + part);
            rest = part.slice(pos);
          }
          let last = pieces.length - 1, inner = pieces[last];
          if (!inner)
            throw new RangeError("Invalid path: " + part);
          let rule = new Rule(tags2, mode, last > 0 ? pieces.slice(0, last) : null);
          byName[inner] = rule.sort(byName[inner]);
        }
    }
    return ruleNodeProp.add(byName);
  }
  var ruleNodeProp = new NodeProp({
    combine(a, b) {
      let cur, root, take;
      while (a || b) {
        if (!a || b && a.depth <= b.depth) {
          take = b;
          b = b.next;
        } else {
          take = a;
          a = a.next;
        }
        if (cur && cur.mode == take.mode && !take.context && !cur.context)
          continue;
        let copy = new Rule(take.tags, take.mode, take.context);
        if (cur)
          cur.next = copy;
        else
          root = copy;
        cur = copy;
      }
      return root;
    }
  });
  var Rule = class {
    constructor(tags2, mode, context, next) {
      this.tags = tags2;
      this.mode = mode;
      this.context = context;
      this.next = next;
    }
    get opaque() {
      return this.mode == 0;
    }
    get inherit() {
      return this.mode == 1;
    }
    sort(other) {
      if (!other || other.depth < this.depth) {
        this.next = other;
        return this;
      }
      other.next = this.sort(other.next);
      return other;
    }
    get depth() {
      return this.context ? this.context.length : 0;
    }
  };
  Rule.empty = new Rule([], 2, null);
  function tagHighlighter(tags2, options) {
    let map = /* @__PURE__ */ Object.create(null);
    for (let style of tags2) {
      if (!Array.isArray(style.tag))
        map[style.tag.id] = style.class;
      else
        for (let tag of style.tag)
          map[tag.id] = style.class;
    }
    let { scope, all = null } = options || {};
    return {
      style: (tags3) => {
        let cls = all;
        for (let tag of tags3) {
          for (let sub of tag.set) {
            let tagClass = map[sub.id];
            if (tagClass) {
              cls = cls ? cls + " " + tagClass : tagClass;
              break;
            }
          }
        }
        return cls;
      },
      scope
    };
  }
  var t = Tag.define;
  var comment = t();
  var name = t();
  var typeName = t(name);
  var propertyName = t(name);
  var literal = t();
  var string = t(literal);
  var number = t(literal);
  var content = t();
  var heading = t(content);
  var keyword = t();
  var operator = t();
  var punctuation = t();
  var bracket = t(punctuation);
  var meta = t();
  var tags = {
    /**
    A comment.
    */
    comment,
    /**
    A line [comment](#highlight.tags.comment).
    */
    lineComment: t(comment),
    /**
    A block [comment](#highlight.tags.comment).
    */
    blockComment: t(comment),
    /**
    A documentation [comment](#highlight.tags.comment).
    */
    docComment: t(comment),
    /**
    Any kind of identifier.
    */
    name,
    /**
    The [name](#highlight.tags.name) of a variable.
    */
    variableName: t(name),
    /**
    A type [name](#highlight.tags.name).
    */
    typeName,
    /**
    A tag name (subtag of [`typeName`](#highlight.tags.typeName)).
    */
    tagName: t(typeName),
    /**
    A property or field [name](#highlight.tags.name).
    */
    propertyName,
    /**
    An attribute name (subtag of [`propertyName`](#highlight.tags.propertyName)).
    */
    attributeName: t(propertyName),
    /**
    The [name](#highlight.tags.name) of a class.
    */
    className: t(name),
    /**
    A label [name](#highlight.tags.name).
    */
    labelName: t(name),
    /**
    A namespace [name](#highlight.tags.name).
    */
    namespace: t(name),
    /**
    The [name](#highlight.tags.name) of a macro.
    */
    macroName: t(name),
    /**
    A literal value.
    */
    literal,
    /**
    A string [literal](#highlight.tags.literal).
    */
    string,
    /**
    A documentation [string](#highlight.tags.string).
    */
    docString: t(string),
    /**
    A character literal (subtag of [string](#highlight.tags.string)).
    */
    character: t(string),
    /**
    An attribute value (subtag of [string](#highlight.tags.string)).
    */
    attributeValue: t(string),
    /**
    A number [literal](#highlight.tags.literal).
    */
    number,
    /**
    An integer [number](#highlight.tags.number) literal.
    */
    integer: t(number),
    /**
    A floating-point [number](#highlight.tags.number) literal.
    */
    float: t(number),
    /**
    A boolean [literal](#highlight.tags.literal).
    */
    bool: t(literal),
    /**
    Regular expression [literal](#highlight.tags.literal).
    */
    regexp: t(literal),
    /**
    An escape [literal](#highlight.tags.literal), for example a
    backslash escape in a string.
    */
    escape: t(literal),
    /**
    A color [literal](#highlight.tags.literal).
    */
    color: t(literal),
    /**
    A URL [literal](#highlight.tags.literal).
    */
    url: t(literal),
    /**
    A language keyword.
    */
    keyword,
    /**
    The [keyword](#highlight.tags.keyword) for the self or this
    object.
    */
    self: t(keyword),
    /**
    The [keyword](#highlight.tags.keyword) for null.
    */
    null: t(keyword),
    /**
    A [keyword](#highlight.tags.keyword) denoting some atomic value.
    */
    atom: t(keyword),
    /**
    A [keyword](#highlight.tags.keyword) that represents a unit.
    */
    unit: t(keyword),
    /**
    A modifier [keyword](#highlight.tags.keyword).
    */
    modifier: t(keyword),
    /**
    A [keyword](#highlight.tags.keyword) that acts as an operator.
    */
    operatorKeyword: t(keyword),
    /**
    A control-flow related [keyword](#highlight.tags.keyword).
    */
    controlKeyword: t(keyword),
    /**
    A [keyword](#highlight.tags.keyword) that defines something.
    */
    definitionKeyword: t(keyword),
    /**
    A [keyword](#highlight.tags.keyword) related to defining or
    interfacing with modules.
    */
    moduleKeyword: t(keyword),
    /**
    An operator.
    */
    operator,
    /**
    An [operator](#highlight.tags.operator) that dereferences something.
    */
    derefOperator: t(operator),
    /**
    Arithmetic-related [operator](#highlight.tags.operator).
    */
    arithmeticOperator: t(operator),
    /**
    Logical [operator](#highlight.tags.operator).
    */
    logicOperator: t(operator),
    /**
    Bit [operator](#highlight.tags.operator).
    */
    bitwiseOperator: t(operator),
    /**
    Comparison [operator](#highlight.tags.operator).
    */
    compareOperator: t(operator),
    /**
    [Operator](#highlight.tags.operator) that updates its operand.
    */
    updateOperator: t(operator),
    /**
    [Operator](#highlight.tags.operator) that defines something.
    */
    definitionOperator: t(operator),
    /**
    Type-related [operator](#highlight.tags.operator).
    */
    typeOperator: t(operator),
    /**
    Control-flow [operator](#highlight.tags.operator).
    */
    controlOperator: t(operator),
    /**
    Program or markup punctuation.
    */
    punctuation,
    /**
    [Punctuation](#highlight.tags.punctuation) that separates
    things.
    */
    separator: t(punctuation),
    /**
    Bracket-style [punctuation](#highlight.tags.punctuation).
    */
    bracket,
    /**
    Angle [brackets](#highlight.tags.bracket) (usually `<` and `>`
    tokens).
    */
    angleBracket: t(bracket),
    /**
    Square [brackets](#highlight.tags.bracket) (usually `[` and `]`
    tokens).
    */
    squareBracket: t(bracket),
    /**
    Parentheses (usually `(` and `)` tokens). Subtag of
    [bracket](#highlight.tags.bracket).
    */
    paren: t(bracket),
    /**
    Braces (usually `{` and `}` tokens). Subtag of
    [bracket](#highlight.tags.bracket).
    */
    brace: t(bracket),
    /**
    Content, for example plain text in XML or markup documents.
    */
    content,
    /**
    [Content](#highlight.tags.content) that represents a heading.
    */
    heading,
    /**
    A level 1 [heading](#highlight.tags.heading).
    */
    heading1: t(heading),
    /**
    A level 2 [heading](#highlight.tags.heading).
    */
    heading2: t(heading),
    /**
    A level 3 [heading](#highlight.tags.heading).
    */
    heading3: t(heading),
    /**
    A level 4 [heading](#highlight.tags.heading).
    */
    heading4: t(heading),
    /**
    A level 5 [heading](#highlight.tags.heading).
    */
    heading5: t(heading),
    /**
    A level 6 [heading](#highlight.tags.heading).
    */
    heading6: t(heading),
    /**
    A prose [content](#highlight.tags.content) separator (such as a horizontal rule).
    */
    contentSeparator: t(content),
    /**
    [Content](#highlight.tags.content) that represents a list.
    */
    list: t(content),
    /**
    [Content](#highlight.tags.content) that represents a quote.
    */
    quote: t(content),
    /**
    [Content](#highlight.tags.content) that is emphasized.
    */
    emphasis: t(content),
    /**
    [Content](#highlight.tags.content) that is styled strong.
    */
    strong: t(content),
    /**
    [Content](#highlight.tags.content) that is part of a link.
    */
    link: t(content),
    /**
    [Content](#highlight.tags.content) that is styled as code or
    monospace.
    */
    monospace: t(content),
    /**
    [Content](#highlight.tags.content) that has a strike-through
    style.
    */
    strikethrough: t(content),
    /**
    Inserted text in a change-tracking format.
    */
    inserted: t(),
    /**
    Deleted text.
    */
    deleted: t(),
    /**
    Changed text.
    */
    changed: t(),
    /**
    An invalid or unsyntactic element.
    */
    invalid: t(),
    /**
    Metadata or meta-instruction.
    */
    meta,
    /**
    [Metadata](#highlight.tags.meta) that applies to the entire
    document.
    */
    documentMeta: t(meta),
    /**
    [Metadata](#highlight.tags.meta) that annotates or adds
    attributes to a given syntactic element.
    */
    annotation: t(meta),
    /**
    Processing instruction or preprocessor directive. Subtag of
    [meta](#highlight.tags.meta).
    */
    processingInstruction: t(meta),
    /**
    [Modifier](#highlight.Tag^defineModifier) that indicates that a
    given element is being defined. Expected to be used with the
    various [name](#highlight.tags.name) tags.
    */
    definition: Tag.defineModifier("definition"),
    /**
    [Modifier](#highlight.Tag^defineModifier) that indicates that
    something is constant. Mostly expected to be used with
    [variable names](#highlight.tags.variableName).
    */
    constant: Tag.defineModifier("constant"),
    /**
    [Modifier](#highlight.Tag^defineModifier) used to indicate that
    a [variable](#highlight.tags.variableName) or [property
    name](#highlight.tags.propertyName) is being called or defined
    as a function.
    */
    function: Tag.defineModifier("function"),
    /**
    [Modifier](#highlight.Tag^defineModifier) that can be applied to
    [names](#highlight.tags.name) to indicate that they belong to
    the language's standard environment.
    */
    standard: Tag.defineModifier("standard"),
    /**
    [Modifier](#highlight.Tag^defineModifier) that indicates a given
    [names](#highlight.tags.name) is local to some scope.
    */
    local: Tag.defineModifier("local"),
    /**
    A generic variant [modifier](#highlight.Tag^defineModifier) that
    can be used to tag language-specific alternative variants of
    some common tag. It is recommended for themes to define special
    forms of at least the [string](#highlight.tags.string) and
    [variable name](#highlight.tags.variableName) tags, since those
    come up a lot.
    */
    special: Tag.defineModifier("special")
  };
  for (let name2 in tags) {
    let val = tags[name2];
    if (val instanceof Tag)
      val.name = name2;
  }
  var classHighlighter = tagHighlighter([
    { tag: tags.link, class: "tok-link" },
    { tag: tags.heading, class: "tok-heading" },
    { tag: tags.emphasis, class: "tok-emphasis" },
    { tag: tags.strong, class: "tok-strong" },
    { tag: tags.keyword, class: "tok-keyword" },
    { tag: tags.atom, class: "tok-atom" },
    { tag: tags.bool, class: "tok-bool" },
    { tag: tags.url, class: "tok-url" },
    { tag: tags.labelName, class: "tok-labelName" },
    { tag: tags.inserted, class: "tok-inserted" },
    { tag: tags.deleted, class: "tok-deleted" },
    { tag: tags.literal, class: "tok-literal" },
    { tag: tags.string, class: "tok-string" },
    { tag: tags.number, class: "tok-number" },
    { tag: [tags.regexp, tags.escape, tags.special(tags.string)], class: "tok-string2" },
    { tag: tags.variableName, class: "tok-variableName" },
    { tag: tags.local(tags.variableName), class: "tok-variableName tok-local" },
    { tag: tags.definition(tags.variableName), class: "tok-variableName tok-definition" },
    { tag: tags.special(tags.variableName), class: "tok-variableName2" },
    { tag: tags.definition(tags.propertyName), class: "tok-propertyName tok-definition" },
    { tag: tags.typeName, class: "tok-typeName" },
    { tag: tags.namespace, class: "tok-namespace" },
    { tag: tags.className, class: "tok-className" },
    { tag: tags.macroName, class: "tok-macroName" },
    { tag: tags.propertyName, class: "tok-propertyName" },
    { tag: tags.operator, class: "tok-operator" },
    { tag: tags.comment, class: "tok-comment" },
    { tag: tags.meta, class: "tok-meta" },
    { tag: tags.invalid, class: "tok-invalid" },
    { tag: tags.punctuation, class: "tok-punctuation" }
  ]);

  // node_modules/@lezer/markdown/dist/index.js
  var CompositeBlock = class _CompositeBlock {
    static create(type, value, from, parentHash, end) {
      let hash = parentHash + (parentHash << 8) + type + (value << 4) | 0;
      return new _CompositeBlock(type, value, from, hash, end, [], []);
    }
    constructor(type, value, from, hash, end, children, positions) {
      this.type = type;
      this.value = value;
      this.from = from;
      this.hash = hash;
      this.end = end;
      this.children = children;
      this.positions = positions;
      this.blank = false;
      this.hashProp = [[NodeProp.contextHash, hash]];
    }
    addChild(child, pos) {
      if (child.prop(NodeProp.contextHash) != this.hash)
        child = new Tree(child.type, child.children, child.positions, child.length, this.hashProp);
      this.children.push(child);
      this.positions.push(pos);
    }
    toTree(nodeSet, end = this.end) {
      let last = this.children.length - 1;
      if (last >= 0)
        end = Math.max(end, this.positions[last] + this.children[last].length + this.from);
      return new Tree(nodeSet.types[this.type], this.children, this.positions, end - this.from).balance({
        makeTree: (children, positions, length) => new Tree(NodeType.none, children, positions, length, this.hashProp)
      });
    }
  };
  var Type;
  (function(Type2) {
    Type2[Type2["Document"] = 1] = "Document";
    Type2[Type2["CodeBlock"] = 2] = "CodeBlock";
    Type2[Type2["FencedCode"] = 3] = "FencedCode";
    Type2[Type2["Blockquote"] = 4] = "Blockquote";
    Type2[Type2["HorizontalRule"] = 5] = "HorizontalRule";
    Type2[Type2["BulletList"] = 6] = "BulletList";
    Type2[Type2["OrderedList"] = 7] = "OrderedList";
    Type2[Type2["ListItem"] = 8] = "ListItem";
    Type2[Type2["ATXHeading1"] = 9] = "ATXHeading1";
    Type2[Type2["ATXHeading2"] = 10] = "ATXHeading2";
    Type2[Type2["ATXHeading3"] = 11] = "ATXHeading3";
    Type2[Type2["ATXHeading4"] = 12] = "ATXHeading4";
    Type2[Type2["ATXHeading5"] = 13] = "ATXHeading5";
    Type2[Type2["ATXHeading6"] = 14] = "ATXHeading6";
    Type2[Type2["SetextHeading1"] = 15] = "SetextHeading1";
    Type2[Type2["SetextHeading2"] = 16] = "SetextHeading2";
    Type2[Type2["HTMLBlock"] = 17] = "HTMLBlock";
    Type2[Type2["LinkReference"] = 18] = "LinkReference";
    Type2[Type2["Paragraph"] = 19] = "Paragraph";
    Type2[Type2["CommentBlock"] = 20] = "CommentBlock";
    Type2[Type2["ProcessingInstructionBlock"] = 21] = "ProcessingInstructionBlock";
    Type2[Type2["Escape"] = 22] = "Escape";
    Type2[Type2["Entity"] = 23] = "Entity";
    Type2[Type2["HardBreak"] = 24] = "HardBreak";
    Type2[Type2["Emphasis"] = 25] = "Emphasis";
    Type2[Type2["StrongEmphasis"] = 26] = "StrongEmphasis";
    Type2[Type2["Link"] = 27] = "Link";
    Type2[Type2["Image"] = 28] = "Image";
    Type2[Type2["InlineCode"] = 29] = "InlineCode";
    Type2[Type2["HTMLTag"] = 30] = "HTMLTag";
    Type2[Type2["Comment"] = 31] = "Comment";
    Type2[Type2["ProcessingInstruction"] = 32] = "ProcessingInstruction";
    Type2[Type2["Autolink"] = 33] = "Autolink";
    Type2[Type2["HeaderMark"] = 34] = "HeaderMark";
    Type2[Type2["QuoteMark"] = 35] = "QuoteMark";
    Type2[Type2["ListMark"] = 36] = "ListMark";
    Type2[Type2["LinkMark"] = 37] = "LinkMark";
    Type2[Type2["EmphasisMark"] = 38] = "EmphasisMark";
    Type2[Type2["CodeMark"] = 39] = "CodeMark";
    Type2[Type2["CodeText"] = 40] = "CodeText";
    Type2[Type2["CodeInfo"] = 41] = "CodeInfo";
    Type2[Type2["LinkTitle"] = 42] = "LinkTitle";
    Type2[Type2["LinkLabel"] = 43] = "LinkLabel";
    Type2[Type2["URL"] = 44] = "URL";
  })(Type || (Type = {}));
  var LeafBlock = class {
    /**
    @internal
    */
    constructor(start, content2) {
      this.start = start;
      this.content = content2;
      this.marks = [];
      this.parsers = [];
    }
  };
  var Line = class {
    constructor() {
      this.text = "";
      this.baseIndent = 0;
      this.basePos = 0;
      this.depth = 0;
      this.markers = [];
      this.pos = 0;
      this.indent = 0;
      this.next = -1;
    }
    /**
    @internal
    */
    forward() {
      if (this.basePos > this.pos)
        this.forwardInner();
    }
    /**
    @internal
    */
    forwardInner() {
      let newPos = this.skipSpace(this.basePos);
      this.indent = this.countIndent(newPos, this.pos, this.indent);
      this.pos = newPos;
      this.next = newPos == this.text.length ? -1 : this.text.charCodeAt(newPos);
    }
    /**
    Skip whitespace after the given position, return the position of
    the next non-space character or the end of the line if there's
    only space after `from`.
    */
    skipSpace(from) {
      return skipSpace(this.text, from);
    }
    /**
    @internal
    */
    reset(text) {
      this.text = text;
      this.baseIndent = this.basePos = this.pos = this.indent = 0;
      this.forwardInner();
      this.depth = 1;
      while (this.markers.length)
        this.markers.pop();
    }
    /**
    Move the line's base position forward to the given position.
    This should only be called by composite [block
    parsers](#BlockParser.parse) or [markup skipping
    functions](#NodeSpec.composite).
    */
    moveBase(to) {
      this.basePos = to;
      this.baseIndent = this.countIndent(to, this.pos, this.indent);
    }
    /**
    Move the line's base position forward to the given _column_.
    */
    moveBaseColumn(indent) {
      this.baseIndent = indent;
      this.basePos = this.findColumn(indent);
    }
    /**
    Store a composite-block-level marker. Should be called from
    [markup skipping functions](#NodeSpec.composite) when they
    consume any non-whitespace characters.
    */
    addMarker(elt2) {
      this.markers.push(elt2);
    }
    /**
    Find the column position at `to`, optionally starting at a given
    position and column.
    */
    countIndent(to, from = 0, indent = 0) {
      for (let i = from; i < to; i++)
        indent += this.text.charCodeAt(i) == 9 ? 4 - indent % 4 : 1;
      return indent;
    }
    /**
    Find the position corresponding to the given column.
    */
    findColumn(goal) {
      let i = 0;
      for (let indent = 0; i < this.text.length && indent < goal; i++)
        indent += this.text.charCodeAt(i) == 9 ? 4 - indent % 4 : 1;
      return i;
    }
    /**
    @internal
    */
    scrub() {
      if (!this.baseIndent)
        return this.text;
      let result = "";
      for (let i = 0; i < this.basePos; i++)
        result += " ";
      return result + this.text.slice(this.basePos);
    }
  };
  function skipForList(bl, cx, line) {
    if (line.pos == line.text.length || bl != cx.block && line.indent >= cx.stack[line.depth + 1].value + line.baseIndent)
      return true;
    if (line.indent >= line.baseIndent + 4)
      return false;
    let size = (bl.type == Type.OrderedList ? isOrderedList : isBulletList)(line, cx, false);
    return size > 0 && (bl.type != Type.BulletList || isHorizontalRule(line, cx, false) < 0) && line.text.charCodeAt(line.pos + size - 1) == bl.value;
  }
  var DefaultSkipMarkup = {
    [Type.Blockquote](bl, cx, line) {
      if (line.next != 62)
        return false;
      line.markers.push(elt(Type.QuoteMark, cx.lineStart + line.pos, cx.lineStart + line.pos + 1));
      line.moveBase(line.pos + (space(line.text.charCodeAt(line.pos + 1)) ? 2 : 1));
      bl.end = cx.lineStart + line.text.length;
      return true;
    },
    [Type.ListItem](bl, cx, line) {
      if (line.next < 0) {
        if (bl.blank)
          return false;
      } else {
        if (line.indent < line.baseIndent + bl.value)
          return false;
        bl.blank = false;
      }
      line.moveBaseColumn(line.baseIndent + bl.value);
      return true;
    },
    [Type.OrderedList]: skipForList,
    [Type.BulletList]: skipForList,
    [Type.Document]() {
      return true;
    }
  };
  function space(ch) {
    return ch == 32 || ch == 9 || ch == 10 || ch == 13;
  }
  function skipSpace(line, i = 0) {
    while (i < line.length && space(line.charCodeAt(i)))
      i++;
    return i;
  }
  function skipSpaceBack(line, i, to) {
    while (i > to && space(line.charCodeAt(i - 1)))
      i--;
    return i;
  }
  function isFencedCode(line) {
    if (line.next != 96 && line.next != 126)
      return -1;
    let pos = line.pos + 1;
    while (pos < line.text.length && line.text.charCodeAt(pos) == line.next)
      pos++;
    if (pos < line.pos + 3)
      return -1;
    if (line.next == 96) {
      for (let i = pos; i < line.text.length; i++)
        if (line.text.charCodeAt(i) == 96)
          return -1;
    }
    return pos;
  }
  function isBlockquote(line) {
    return line.next != 62 ? -1 : line.text.charCodeAt(line.pos + 1) == 32 ? 2 : 1;
  }
  function isHorizontalRule(line, cx, breaking) {
    if (line.next != 42 && line.next != 45 && line.next != 95)
      return -1;
    let count = 1;
    for (let pos = line.pos + 1; pos < line.text.length; pos++) {
      let ch = line.text.charCodeAt(pos);
      if (ch == line.next)
        count++;
      else if (!space(ch))
        return -1;
    }
    if (breaking && line.next == 45 && isSetextUnderline(line) > -1 && line.depth == cx.stack.length && cx.parser.leafBlockParsers.indexOf(DefaultLeafBlocks.SetextHeading) > -1)
      return -1;
    return count < 3 ? -1 : 1;
  }
  function inList(cx, type) {
    for (let i = cx.stack.length - 1; i >= 0; i--)
      if (cx.stack[i].type == type)
        return true;
    return false;
  }
  function isBulletList(line, cx, breaking) {
    return (line.next == 45 || line.next == 43 || line.next == 42) && (line.pos == line.text.length - 1 || space(line.text.charCodeAt(line.pos + 1))) && (!breaking || inList(cx, Type.BulletList) || line.skipSpace(line.pos + 2) < line.text.length) ? 1 : -1;
  }
  function isOrderedList(line, cx, breaking) {
    let pos = line.pos, next = line.next;
    for (; ; ) {
      if (next >= 48 && next <= 57)
        pos++;
      else
        break;
      if (pos == line.text.length)
        return -1;
      next = line.text.charCodeAt(pos);
    }
    if (pos == line.pos || pos > line.pos + 9 || next != 46 && next != 41 || pos < line.text.length - 1 && !space(line.text.charCodeAt(pos + 1)) || breaking && !inList(cx, Type.OrderedList) && (line.skipSpace(pos + 1) == line.text.length || pos > line.pos + 1 || line.next != 49))
      return -1;
    return pos + 1 - line.pos;
  }
  function isAtxHeading(line) {
    if (line.next != 35)
      return -1;
    let pos = line.pos + 1;
    while (pos < line.text.length && line.text.charCodeAt(pos) == 35)
      pos++;
    if (pos < line.text.length && !space(line.text.charCodeAt(pos)))
      return -1;
    let size = pos - line.pos;
    return size > 6 ? -1 : size;
  }
  function isSetextUnderline(line) {
    if (line.next != 45 && line.next != 61 || line.indent >= line.baseIndent + 4)
      return -1;
    let pos = line.pos + 1;
    while (pos < line.text.length && line.text.charCodeAt(pos) == line.next)
      pos++;
    let end = pos;
    while (pos < line.text.length && space(line.text.charCodeAt(pos)))
      pos++;
    return pos == line.text.length ? end : -1;
  }
  var EmptyLine = /^[ \t]*$/;
  var CommentEnd = /-->/;
  var ProcessingEnd = /\?>/;
  var HTMLBlockStyle = [
    [/^<(?:script|pre|style|textarea)(?:\s|>|$)/i, /<\/(?:script|pre|style|textarea)>/i],
    [/^\s*<!--/, CommentEnd],
    [/^\s*<\?/, ProcessingEnd],
    [/^\s*<![A-Z]/, />/],
    [/^\s*<!\[CDATA\[/, /\]\]>/],
    [/^\s*<\/?(?:address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h1|h2|h3|h4|h5|h6|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|nav|noframes|ol|optgroup|option|p|param|section|source|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul)(?:\s|\/?>|$)/i, EmptyLine],
    [/^\s*(?:<\/[a-z][\w-]*\s*>|<[a-z][\w-]*(\s+[a-z:_][\w-.]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*\s*>)\s*$/i, EmptyLine]
  ];
  function isHTMLBlock(line, _cx, breaking) {
    if (line.next != 60)
      return -1;
    let rest = line.text.slice(line.pos);
    for (let i = 0, e = HTMLBlockStyle.length - (breaking ? 1 : 0); i < e; i++)
      if (HTMLBlockStyle[i][0].test(rest))
        return i;
    return -1;
  }
  function getListIndent(line, pos) {
    let indentAfter = line.countIndent(pos, line.pos, line.indent);
    let skipped = line.skipSpace(pos);
    let indented = line.countIndent(skipped, pos, indentAfter);
    return indented >= indentAfter + 5 || skipped == line.text.length ? indentAfter + 1 : indented;
  }
  function addCodeText(marks, from, to) {
    let last = marks.length - 1;
    if (last >= 0 && marks[last].to == from && marks[last].type == Type.CodeText)
      marks[last].to = to;
    else
      marks.push(elt(Type.CodeText, from, to));
  }
  var DefaultBlockParsers = {
    LinkReference: void 0,
    IndentedCode(cx, line) {
      let base = line.baseIndent + 4;
      if (line.indent < base)
        return false;
      let start = line.findColumn(base);
      let from = cx.lineStart + start, to = cx.lineStart + line.text.length;
      let marks = [], pendingMarks = [];
      addCodeText(marks, from, to);
      while (cx.nextLine() && line.depth >= cx.stack.length) {
        if (line.pos == line.text.length) {
          addCodeText(pendingMarks, cx.lineStart - 1, cx.lineStart);
          for (let m of line.markers)
            pendingMarks.push(m);
        } else if (line.indent < base) {
          break;
        } else {
          if (pendingMarks.length) {
            for (let m of pendingMarks) {
              if (m.type == Type.CodeText)
                addCodeText(marks, m.from, m.to);
              else
                marks.push(m);
            }
            pendingMarks = [];
          }
          addCodeText(marks, cx.lineStart - 1, cx.lineStart);
          for (let m of line.markers)
            marks.push(m);
          to = cx.lineStart + line.text.length;
          let codeStart = cx.lineStart + line.findColumn(line.baseIndent + 4);
          if (codeStart < to)
            addCodeText(marks, codeStart, to);
        }
      }
      if (pendingMarks.length) {
        pendingMarks = pendingMarks.filter((m) => m.type != Type.CodeText);
        if (pendingMarks.length)
          line.markers = pendingMarks.concat(line.markers);
      }
      cx.addNode(cx.buffer.writeElements(marks, -from).finish(Type.CodeBlock, to - from), from);
      return true;
    },
    FencedCode(cx, line) {
      let fenceEnd = isFencedCode(line);
      if (fenceEnd < 0)
        return false;
      let from = cx.lineStart + line.pos, ch = line.next, len = fenceEnd - line.pos;
      let infoFrom = line.skipSpace(fenceEnd), infoTo = skipSpaceBack(line.text, line.text.length, infoFrom);
      let marks = [elt(Type.CodeMark, from, from + len)];
      if (infoFrom < infoTo)
        marks.push(elt(Type.CodeInfo, cx.lineStart + infoFrom, cx.lineStart + infoTo));
      for (let first = true, empty = true, hasLine = false; cx.nextLine() && line.depth >= cx.stack.length; first = false) {
        let i = line.pos;
        if (line.indent - line.baseIndent < 4)
          while (i < line.text.length && line.text.charCodeAt(i) == ch)
            i++;
        if (i - line.pos >= len && line.skipSpace(i) == line.text.length) {
          for (let m of line.markers)
            marks.push(m);
          if (empty && hasLine)
            addCodeText(marks, cx.lineStart - 1, cx.lineStart);
          marks.push(elt(Type.CodeMark, cx.lineStart + line.pos, cx.lineStart + i));
          cx.nextLine();
          break;
        } else {
          hasLine = true;
          if (!first) {
            addCodeText(marks, cx.lineStart - 1, cx.lineStart);
            empty = false;
          }
          for (let m of line.markers)
            marks.push(m);
          let textStart = cx.lineStart + line.basePos, textEnd = cx.lineStart + line.text.length;
          if (textStart < textEnd) {
            addCodeText(marks, textStart, textEnd);
            empty = false;
          }
        }
      }
      cx.addNode(cx.buffer.writeElements(marks, -from).finish(Type.FencedCode, cx.prevLineEnd() - from), from);
      return true;
    },
    Blockquote(cx, line) {
      let size = isBlockquote(line);
      if (size < 0)
        return false;
      cx.startContext(Type.Blockquote, line.pos);
      cx.addNode(Type.QuoteMark, cx.lineStart + line.pos, cx.lineStart + line.pos + 1);
      line.moveBase(line.pos + size);
      return null;
    },
    HorizontalRule(cx, line) {
      if (isHorizontalRule(line, cx, false) < 0)
        return false;
      let from = cx.lineStart + line.pos;
      cx.nextLine();
      cx.addNode(Type.HorizontalRule, from);
      return true;
    },
    BulletList(cx, line) {
      let size = isBulletList(line, cx, false);
      if (size < 0)
        return false;
      if (cx.block.type != Type.BulletList)
        cx.startContext(Type.BulletList, line.basePos, line.next);
      let newBase = getListIndent(line, line.pos + 1);
      cx.startContext(Type.ListItem, line.basePos, newBase - line.baseIndent);
      cx.addNode(Type.ListMark, cx.lineStart + line.pos, cx.lineStart + line.pos + size);
      line.moveBaseColumn(newBase);
      cx.block.blank = line.basePos == line.text.length;
      return null;
    },
    OrderedList(cx, line) {
      let size = isOrderedList(line, cx, false);
      if (size < 0)
        return false;
      if (cx.block.type != Type.OrderedList)
        cx.startContext(Type.OrderedList, line.basePos, line.text.charCodeAt(line.pos + size - 1));
      let newBase = getListIndent(line, line.pos + size);
      cx.startContext(Type.ListItem, line.basePos, newBase - line.baseIndent);
      cx.addNode(Type.ListMark, cx.lineStart + line.pos, cx.lineStart + line.pos + size);
      line.moveBaseColumn(newBase);
      cx.block.blank = line.basePos == line.text.length;
      return null;
    },
    ATXHeading(cx, line) {
      let size = isAtxHeading(line);
      if (size < 0)
        return false;
      let off = line.pos, from = cx.lineStart + off;
      let endOfSpace = skipSpaceBack(line.text, line.text.length, off), after = endOfSpace;
      while (after > off && line.text.charCodeAt(after - 1) == line.next)
        after--;
      if (after == endOfSpace || after == off || !space(line.text.charCodeAt(after - 1)))
        after = line.text.length;
      let buf = cx.buffer.write(Type.HeaderMark, 0, size).writeElements(cx.parser.parseInline(line.text.slice(off + size + 1, after), from + size + 1), -from);
      if (after < line.text.length)
        buf.write(Type.HeaderMark, after - off, endOfSpace - off);
      let node = buf.finish(Type.ATXHeading1 - 1 + size, line.text.length - off);
      cx.nextLine();
      cx.addNode(node, from);
      return true;
    },
    HTMLBlock(cx, line) {
      let type = isHTMLBlock(line, cx, false);
      if (type < 0)
        return false;
      let from = cx.lineStart + line.pos, end = HTMLBlockStyle[type][1];
      let marks = [], trailing = end != EmptyLine;
      while (!end.test(line.text) && cx.nextLine()) {
        if (line.depth < cx.stack.length) {
          trailing = false;
          break;
        }
        for (let m of line.markers)
          marks.push(m);
      }
      if (trailing)
        cx.nextLine();
      let nodeType = end == CommentEnd ? Type.CommentBlock : end == ProcessingEnd ? Type.ProcessingInstructionBlock : Type.HTMLBlock;
      let to = cx.prevLineEnd();
      cx.addNode(cx.buffer.writeElements(marks, -from).finish(nodeType, to - from), from);
      return true;
    },
    SetextHeading: void 0
    // Specifies relative precedence for block-continue function
  };
  var LinkReferenceParser = class {
    constructor(leaf) {
      this.stage = 0;
      this.elts = [];
      this.pos = 0;
      this.start = leaf.start;
      this.advance(leaf.content);
    }
    nextLine(cx, line, leaf) {
      if (this.stage == -1)
        return false;
      let content2 = leaf.content + "\n" + line.scrub();
      let finish = this.advance(content2);
      if (finish > -1 && finish < content2.length)
        return this.complete(cx, leaf, finish);
      return false;
    }
    finish(cx, leaf) {
      if ((this.stage == 2 || this.stage == 3) && skipSpace(leaf.content, this.pos) == leaf.content.length)
        return this.complete(cx, leaf, leaf.content.length);
      return false;
    }
    complete(cx, leaf, len) {
      cx.addLeafElement(leaf, elt(Type.LinkReference, this.start, this.start + len, this.elts));
      return true;
    }
    nextStage(elt2) {
      if (elt2) {
        this.pos = elt2.to - this.start;
        this.elts.push(elt2);
        this.stage++;
        return true;
      }
      if (elt2 === false)
        this.stage = -1;
      return false;
    }
    advance(content2) {
      for (; ; ) {
        if (this.stage == -1) {
          return -1;
        } else if (this.stage == 0) {
          if (!this.nextStage(parseLinkLabel(content2, this.pos, this.start, true)))
            return -1;
          if (content2.charCodeAt(this.pos) != 58)
            return this.stage = -1;
          this.elts.push(elt(Type.LinkMark, this.pos + this.start, this.pos + this.start + 1));
          this.pos++;
        } else if (this.stage == 1) {
          if (!this.nextStage(parseURL(content2, skipSpace(content2, this.pos), this.start)))
            return -1;
        } else if (this.stage == 2) {
          let skip = skipSpace(content2, this.pos), end = 0;
          if (skip > this.pos) {
            let title = parseLinkTitle(content2, skip, this.start);
            if (title) {
              let titleEnd = lineEnd(content2, title.to - this.start);
              if (titleEnd > 0) {
                this.nextStage(title);
                end = titleEnd;
              }
            }
          }
          if (!end)
            end = lineEnd(content2, this.pos);
          return end > 0 && end < content2.length ? end : -1;
        } else {
          return lineEnd(content2, this.pos);
        }
      }
    }
  };
  function lineEnd(text, pos) {
    for (; pos < text.length; pos++) {
      let next = text.charCodeAt(pos);
      if (next == 10)
        break;
      if (!space(next))
        return -1;
    }
    return pos;
  }
  var SetextHeadingParser = class {
    nextLine(cx, line, leaf) {
      let underline = line.depth < cx.stack.length ? -1 : isSetextUnderline(line);
      let next = line.next;
      if (underline < 0)
        return false;
      let underlineMark = elt(Type.HeaderMark, cx.lineStart + line.pos, cx.lineStart + underline);
      for (let m of line.markers)
        leaf.marks.push(m);
      cx.nextLine();
      cx.addLeafElement(leaf, elt(next == 61 ? Type.SetextHeading1 : Type.SetextHeading2, leaf.start, cx.prevLineEnd(), [
        ...cx.parser.parseInline(leaf.content, leaf.start),
        underlineMark
      ]));
      return true;
    }
    finish() {
      return false;
    }
  };
  var DefaultLeafBlocks = {
    LinkReference(_, leaf) {
      return leaf.content.charCodeAt(0) == 91 ? new LinkReferenceParser(leaf) : null;
    },
    SetextHeading() {
      return new SetextHeadingParser();
    }
  };
  var DefaultEndLeaf = [
    (_, line) => isAtxHeading(line) >= 0,
    (_, line) => isFencedCode(line) >= 0,
    (_, line) => isBlockquote(line) >= 0,
    (p, line) => isBulletList(line, p, true) >= 0,
    (p, line) => isOrderedList(line, p, true) >= 0,
    (p, line) => isHorizontalRule(line, p, true) >= 0,
    (p, line) => isHTMLBlock(line, p, true) >= 0
  ];
  var scanLineResult = { text: "", end: 0 };
  var BlockContext = class {
    /**
    @internal
    */
    constructor(parser2, input, fragments, ranges) {
      this.parser = parser2;
      this.input = input;
      this.ranges = ranges;
      this.line = new Line();
      this.atEnd = false;
      this.reusePlaceholders = /* @__PURE__ */ new Map();
      this.stoppedAt = null;
      this.rangeI = 0;
      this.to = ranges[ranges.length - 1].to;
      this.lineStart = this.absoluteLineStart = this.absoluteLineEnd = ranges[0].from;
      this.block = CompositeBlock.create(Type.Document, 0, this.lineStart, 0, 0);
      this.stack = [this.block];
      this.fragments = fragments.length ? new FragmentCursor(fragments, input) : null;
      this.readLine();
    }
    get parsedPos() {
      return this.absoluteLineStart;
    }
    advance() {
      if (this.stoppedAt != null && this.absoluteLineStart > this.stoppedAt)
        return this.finish();
      let { line } = this;
      for (; ; ) {
        for (let markI = 0; ; ) {
          let next = line.depth < this.stack.length ? this.stack[this.stack.length - 1] : null;
          while (markI < line.markers.length && (!next || line.markers[markI].from < next.end)) {
            let mark = line.markers[markI++];
            this.addNode(mark.type, mark.from, mark.to);
          }
          if (!next)
            break;
          this.finishContext();
        }
        if (line.pos < line.text.length)
          break;
        if (!this.nextLine())
          return this.finish();
      }
      if (this.fragments && this.reuseFragment(line.basePos))
        return null;
      start: for (; ; ) {
        for (let type of this.parser.blockParsers)
          if (type) {
            let result = type(this, line);
            if (result != false) {
              if (result == true)
                return null;
              line.forward();
              continue start;
            }
          }
        break;
      }
      if (line.pos == line.text.length)
        return this.nextLine() ? null : this.finish();
      let leaf = new LeafBlock(this.lineStart + line.pos, line.text.slice(line.pos));
      for (let parse of this.parser.leafBlockParsers)
        if (parse) {
          let parser2 = parse(this, leaf);
          if (parser2)
            leaf.parsers.push(parser2);
        }
      lines: while (this.nextLine()) {
        if (line.pos == line.text.length)
          break;
        if (line.indent < line.baseIndent + 4) {
          for (let stop of this.parser.endLeafBlock)
            if (stop(this, line, leaf))
              break lines;
        }
        for (let parser2 of leaf.parsers)
          if (parser2.nextLine(this, line, leaf))
            return null;
        leaf.content += "\n" + line.scrub();
        for (let m of line.markers)
          leaf.marks.push(m);
      }
      this.finishLeaf(leaf);
      return null;
    }
    stopAt(pos) {
      if (this.stoppedAt != null && this.stoppedAt < pos)
        throw new RangeError("Can't move stoppedAt forward");
      this.stoppedAt = pos;
    }
    reuseFragment(start) {
      if (!this.fragments.moveTo(this.absoluteLineStart + start, this.absoluteLineStart) || !this.fragments.matches(this.block.hash))
        return false;
      let taken = this.fragments.takeNodes(this);
      if (!taken)
        return false;
      this.absoluteLineStart += taken;
      this.lineStart = toRelative(this.absoluteLineStart, this.ranges);
      this.moveRangeI();
      if (this.absoluteLineStart < this.to) {
        this.lineStart++;
        this.absoluteLineStart++;
        this.readLine();
      } else {
        this.atEnd = true;
        this.readLine();
      }
      return true;
    }
    /**
    The number of parent blocks surrounding the current block.
    */
    get depth() {
      return this.stack.length;
    }
    /**
    Get the type of the parent block at the given depth. When no
    depth is passed, return the type of the innermost parent.
    */
    parentType(depth = this.depth - 1) {
      return this.parser.nodeSet.types[this.stack[depth].type];
    }
    /**
    Move to the next input line. This should only be called by
    (non-composite) [block parsers](#BlockParser.parse) that consume
    the line directly, or leaf block parser
    [`nextLine`](#LeafBlockParser.nextLine) methods when they
    consume the current line (and return true).
    */
    nextLine() {
      this.lineStart += this.line.text.length;
      if (this.absoluteLineEnd >= this.to) {
        this.absoluteLineStart = this.absoluteLineEnd;
        this.atEnd = true;
        this.readLine();
        return false;
      } else {
        this.lineStart++;
        this.absoluteLineStart = this.absoluteLineEnd + 1;
        this.moveRangeI();
        this.readLine();
        return true;
      }
    }
    /**
    Retrieve the text of the line after the current one, without
    actually moving the context's current line forward.
    */
    peekLine() {
      return this.scanLine(this.absoluteLineEnd + 1).text;
    }
    moveRangeI() {
      while (this.rangeI < this.ranges.length - 1 && this.absoluteLineStart >= this.ranges[this.rangeI].to) {
        this.rangeI++;
        this.absoluteLineStart = Math.max(this.absoluteLineStart, this.ranges[this.rangeI].from);
      }
    }
    /**
    @internal
    Collect the text for the next line.
    */
    scanLine(start) {
      let r = scanLineResult;
      r.end = start;
      if (start >= this.to) {
        r.text = "";
      } else {
        r.text = this.lineChunkAt(start);
        r.end += r.text.length;
        if (this.ranges.length > 1) {
          let textOffset = this.absoluteLineStart, rangeI = this.rangeI;
          while (this.ranges[rangeI].to < r.end) {
            rangeI++;
            let nextFrom = this.ranges[rangeI].from;
            let after = this.lineChunkAt(nextFrom);
            r.end = nextFrom + after.length;
            r.text = r.text.slice(0, this.ranges[rangeI - 1].to - textOffset) + after;
            textOffset = r.end - r.text.length;
          }
        }
      }
      return r;
    }
    /**
    @internal
    Populate this.line with the content of the next line. Skip
    leading characters covered by composite blocks.
    */
    readLine() {
      let { line } = this, { text, end } = this.scanLine(this.absoluteLineStart);
      this.absoluteLineEnd = end;
      line.reset(text);
      for (; line.depth < this.stack.length; line.depth++) {
        let cx = this.stack[line.depth], handler = this.parser.skipContextMarkup[cx.type];
        if (!handler)
          throw new Error("Unhandled block context " + Type[cx.type]);
        let marks = this.line.markers.length;
        if (!handler(cx, this, line)) {
          if (this.line.markers.length > marks)
            cx.end = this.line.markers[this.line.markers.length - 1].to;
          line.forward();
          break;
        }
        line.forward();
      }
    }
    lineChunkAt(pos) {
      let next = this.input.chunk(pos), text;
      if (!this.input.lineChunks) {
        let eol = next.indexOf("\n");
        text = eol < 0 ? next : next.slice(0, eol);
      } else {
        text = next == "\n" ? "" : next;
      }
      return pos + text.length > this.to ? text.slice(0, this.to - pos) : text;
    }
    /**
    The end position of the previous line.
    */
    prevLineEnd() {
      return this.atEnd ? this.lineStart : this.lineStart - 1;
    }
    /**
    @internal
    */
    startContext(type, start, value = 0) {
      this.block = CompositeBlock.create(type, value, this.lineStart + start, this.block.hash, this.lineStart + this.line.text.length);
      this.stack.push(this.block);
    }
    /**
    Start a composite block. Should only be called from [block
    parser functions](#BlockParser.parse) that return null.
    */
    startComposite(type, start, value = 0) {
      this.startContext(this.parser.getNodeType(type), start, value);
    }
    /**
    @internal
    */
    addNode(block, from, to) {
      if (typeof block == "number")
        block = new Tree(this.parser.nodeSet.types[block], none, none, (to !== null && to !== void 0 ? to : this.prevLineEnd()) - from);
      this.block.addChild(block, from - this.block.from);
    }
    /**
    Add a block element. Can be called by [block
    parsers](#BlockParser.parse).
    */
    addElement(elt2) {
      this.block.addChild(elt2.toTree(this.parser.nodeSet), elt2.from - this.block.from);
    }
    /**
    Add a block element from a [leaf parser](#LeafBlockParser). This
    makes sure any extra composite block markup (such as blockquote
    markers) inside the block are also added to the syntax tree.
    */
    addLeafElement(leaf, elt2) {
      this.addNode(this.buffer.writeElements(injectMarks(elt2.children, leaf.marks), -elt2.from).finish(elt2.type, elt2.to - elt2.from), elt2.from);
    }
    /**
    @internal
    */
    finishContext() {
      let cx = this.stack.pop();
      let top = this.stack[this.stack.length - 1];
      top.addChild(cx.toTree(this.parser.nodeSet), cx.from - top.from);
      this.block = top;
    }
    finish() {
      while (this.stack.length > 1)
        this.finishContext();
      return this.addGaps(this.block.toTree(this.parser.nodeSet, this.lineStart));
    }
    addGaps(tree) {
      return this.ranges.length > 1 ? injectGaps(this.ranges, 0, tree.topNode, this.ranges[0].from, this.reusePlaceholders) : tree;
    }
    /**
    @internal
    */
    finishLeaf(leaf) {
      for (let parser2 of leaf.parsers)
        if (parser2.finish(this, leaf))
          return;
      let inline2 = injectMarks(this.parser.parseInline(leaf.content, leaf.start), leaf.marks);
      this.addNode(this.buffer.writeElements(inline2, -leaf.start).finish(Type.Paragraph, leaf.content.length), leaf.start);
    }
    elt(type, from, to, children) {
      if (typeof type == "string")
        return elt(this.parser.getNodeType(type), from, to, children);
      return new TreeElement(type, from);
    }
    /**
    @internal
    */
    get buffer() {
      return new Buffer2(this.parser.nodeSet);
    }
  };
  function injectGaps(ranges, rangeI, tree, offset, dummies) {
    let rangeEnd = ranges[rangeI].to;
    let children = [], positions = [], start = tree.from + offset;
    function movePastNext(upto, inclusive) {
      while (inclusive ? upto >= rangeEnd : upto > rangeEnd) {
        let size = ranges[rangeI + 1].from - rangeEnd;
        offset += size;
        upto += size;
        rangeI++;
        rangeEnd = ranges[rangeI].to;
      }
    }
    for (let ch = tree.firstChild; ch; ch = ch.nextSibling) {
      movePastNext(ch.from + offset, true);
      let from = ch.from + offset, node, reuse = dummies.get(ch.tree);
      if (reuse) {
        node = reuse;
      } else if (ch.to + offset > rangeEnd) {
        node = injectGaps(ranges, rangeI, ch, offset, dummies);
        movePastNext(ch.to + offset, false);
      } else {
        node = ch.toTree();
      }
      children.push(node);
      positions.push(from - start);
    }
    movePastNext(tree.to + offset, false);
    return new Tree(tree.type, children, positions, tree.to + offset - start, tree.tree ? tree.tree.propValues : void 0);
  }
  var MarkdownParser = class _MarkdownParser extends Parser {
    /**
    @internal
    */
    constructor(nodeSet, blockParsers, leafBlockParsers, blockNames2, endLeafBlock, skipContextMarkup, inlineParsers, inlineNames, wrappers) {
      super();
      this.nodeSet = nodeSet;
      this.blockParsers = blockParsers;
      this.leafBlockParsers = leafBlockParsers;
      this.blockNames = blockNames2;
      this.endLeafBlock = endLeafBlock;
      this.skipContextMarkup = skipContextMarkup;
      this.inlineParsers = inlineParsers;
      this.inlineNames = inlineNames;
      this.wrappers = wrappers;
      this.nodeTypes = /* @__PURE__ */ Object.create(null);
      for (let t2 of nodeSet.types)
        this.nodeTypes[t2.name] = t2.id;
    }
    createParse(input, fragments, ranges) {
      let parse = new BlockContext(this, input, fragments, ranges);
      for (let w of this.wrappers)
        parse = w(parse, input, fragments, ranges);
      return parse;
    }
    /**
    Reconfigure the parser.
    */
    configure(spec) {
      let config = resolveConfig(spec);
      if (!config)
        return this;
      let { nodeSet, skipContextMarkup } = this;
      let blockParsers = this.blockParsers.slice(), leafBlockParsers = this.leafBlockParsers.slice(), blockNames2 = this.blockNames.slice(), inlineParsers = this.inlineParsers.slice(), inlineNames = this.inlineNames.slice(), endLeafBlock = this.endLeafBlock.slice(), wrappers = this.wrappers;
      if (nonEmpty(config.defineNodes)) {
        skipContextMarkup = Object.assign({}, skipContextMarkup);
        let nodeTypes2 = nodeSet.types.slice(), styles;
        for (let s of config.defineNodes) {
          let { name: name2, block, composite, style } = typeof s == "string" ? { name: s } : s;
          if (nodeTypes2.some((t2) => t2.name == name2))
            continue;
          if (composite)
            skipContextMarkup[nodeTypes2.length] = (bl, cx, line) => composite(cx, line, bl.value);
          let id = nodeTypes2.length;
          let group = composite ? ["Block", "BlockContext"] : !block ? void 0 : id >= Type.ATXHeading1 && id <= Type.SetextHeading2 ? ["Block", "LeafBlock", "Heading"] : ["Block", "LeafBlock"];
          nodeTypes2.push(NodeType.define({
            id,
            name: name2,
            props: group && [[NodeProp.group, group]]
          }));
          if (style) {
            if (!styles)
              styles = {};
            if (Array.isArray(style) || style instanceof Tag)
              styles[name2] = style;
            else
              Object.assign(styles, style);
          }
        }
        nodeSet = new NodeSet(nodeTypes2);
        if (styles)
          nodeSet = nodeSet.extend(styleTags(styles));
      }
      if (nonEmpty(config.props))
        nodeSet = nodeSet.extend(...config.props);
      if (nonEmpty(config.remove)) {
        for (let rm of config.remove) {
          let block = this.blockNames.indexOf(rm), inline2 = this.inlineNames.indexOf(rm);
          if (block > -1)
            blockParsers[block] = leafBlockParsers[block] = void 0;
          if (inline2 > -1)
            inlineParsers[inline2] = void 0;
        }
      }
      if (nonEmpty(config.parseBlock)) {
        for (let spec2 of config.parseBlock) {
          let found = blockNames2.indexOf(spec2.name);
          if (found > -1) {
            blockParsers[found] = spec2.parse;
            leafBlockParsers[found] = spec2.leaf;
          } else {
            let pos = spec2.before ? findName(blockNames2, spec2.before) : spec2.after ? findName(blockNames2, spec2.after) + 1 : blockNames2.length - 1;
            blockParsers.splice(pos, 0, spec2.parse);
            leafBlockParsers.splice(pos, 0, spec2.leaf);
            blockNames2.splice(pos, 0, spec2.name);
          }
          if (spec2.endLeaf)
            endLeafBlock.push(spec2.endLeaf);
        }
      }
      if (nonEmpty(config.parseInline)) {
        for (let spec2 of config.parseInline) {
          let found = inlineNames.indexOf(spec2.name);
          if (found > -1) {
            inlineParsers[found] = spec2.parse;
          } else {
            let pos = spec2.before ? findName(inlineNames, spec2.before) : spec2.after ? findName(inlineNames, spec2.after) + 1 : inlineNames.length - 1;
            inlineParsers.splice(pos, 0, spec2.parse);
            inlineNames.splice(pos, 0, spec2.name);
          }
        }
      }
      if (config.wrap)
        wrappers = wrappers.concat(config.wrap);
      return new _MarkdownParser(nodeSet, blockParsers, leafBlockParsers, blockNames2, endLeafBlock, skipContextMarkup, inlineParsers, inlineNames, wrappers);
    }
    /**
    @internal
    */
    getNodeType(name2) {
      let found = this.nodeTypes[name2];
      if (found == null)
        throw new RangeError(`Unknown node type '${name2}'`);
      return found;
    }
    /**
    Parse the given piece of inline text at the given offset,
    returning an array of [`Element`](#Element) objects representing
    the inline content.
    */
    parseInline(text, offset) {
      let cx = new InlineContext(this, text, offset);
      outer: for (let pos = offset; pos < cx.end; ) {
        let next = cx.char(pos);
        for (let token of this.inlineParsers)
          if (token) {
            let result = token(cx, next, pos);
            if (result >= 0) {
              pos = result;
              continue outer;
            }
          }
        pos++;
      }
      return cx.resolveMarkers(0);
    }
  };
  function nonEmpty(a) {
    return a != null && a.length > 0;
  }
  function resolveConfig(spec) {
    if (!Array.isArray(spec))
      return spec;
    if (spec.length == 0)
      return null;
    let conf = resolveConfig(spec[0]);
    if (spec.length == 1)
      return conf;
    let rest = resolveConfig(spec.slice(1));
    if (!rest || !conf)
      return conf || rest;
    let conc = (a, b) => (a || none).concat(b || none);
    let wrapA = conf.wrap, wrapB = rest.wrap;
    return {
      props: conc(conf.props, rest.props),
      defineNodes: conc(conf.defineNodes, rest.defineNodes),
      parseBlock: conc(conf.parseBlock, rest.parseBlock),
      parseInline: conc(conf.parseInline, rest.parseInline),
      remove: conc(conf.remove, rest.remove),
      wrap: !wrapA ? wrapB : !wrapB ? wrapA : (inner, input, fragments, ranges) => wrapA(wrapB(inner, input, fragments, ranges), input, fragments, ranges)
    };
  }
  function findName(names, name2) {
    let found = names.indexOf(name2);
    if (found < 0)
      throw new RangeError(`Position specified relative to unknown parser ${name2}`);
    return found;
  }
  var nodeTypes = [NodeType.none];
  for (let i = 1, name2; name2 = Type[i]; i++) {
    nodeTypes[i] = NodeType.define({
      id: i,
      name: name2,
      props: i >= Type.Escape ? [] : [[NodeProp.group, i in DefaultSkipMarkup ? ["Block", "BlockContext"] : ["Block", "LeafBlock"]]],
      top: name2 == "Document"
    });
  }
  var none = [];
  var Buffer2 = class {
    constructor(nodeSet) {
      this.nodeSet = nodeSet;
      this.content = [];
      this.nodes = [];
    }
    write(type, from, to, children = 0) {
      this.content.push(type, from, to, 4 + children * 4);
      return this;
    }
    writeElements(elts, offset = 0) {
      for (let e of elts)
        e.writeTo(this, offset);
      return this;
    }
    finish(type, length) {
      return Tree.build({
        buffer: this.content,
        nodeSet: this.nodeSet,
        reused: this.nodes,
        topID: type,
        length
      });
    }
  };
  var Element = class {
    /**
    @internal
    */
    constructor(type, from, to, children = none) {
      this.type = type;
      this.from = from;
      this.to = to;
      this.children = children;
    }
    /**
    @internal
    */
    writeTo(buf, offset) {
      let startOff = buf.content.length;
      buf.writeElements(this.children, offset);
      buf.content.push(this.type, this.from + offset, this.to + offset, buf.content.length + 4 - startOff);
    }
    /**
    @internal
    */
    toTree(nodeSet) {
      return new Buffer2(nodeSet).writeElements(this.children, -this.from).finish(this.type, this.to - this.from);
    }
  };
  var TreeElement = class {
    constructor(tree, from) {
      this.tree = tree;
      this.from = from;
    }
    get to() {
      return this.from + this.tree.length;
    }
    get type() {
      return this.tree.type.id;
    }
    get children() {
      return none;
    }
    writeTo(buf, offset) {
      buf.nodes.push(this.tree);
      buf.content.push(buf.nodes.length - 1, this.from + offset, this.to + offset, -1);
    }
    toTree() {
      return this.tree;
    }
  };
  function elt(type, from, to, children) {
    return new Element(type, from, to, children);
  }
  var EmphasisUnderscore = { resolve: "Emphasis", mark: "EmphasisMark" };
  var EmphasisAsterisk = { resolve: "Emphasis", mark: "EmphasisMark" };
  var LinkStart = {};
  var ImageStart = {};
  var InlineDelimiter = class {
    constructor(type, from, to, side, size = to - from) {
      this.type = type;
      this.from = from;
      this.to = to;
      this.side = side;
      this.size = size;
    }
  };
  var Escapable = "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~";
  var Punctuation = /[!"#$%&'()*+,\-.\/:;<=>?@\[\\\]^_`{|}~\xA1\u2010-\u2027]/;
  try {
    Punctuation = new RegExp("[\\p{S}|\\p{P}]", "u");
  } catch (_) {
  }
  var DefaultInline = {
    Escape(cx, next, start) {
      if (next != 92 || start == cx.end - 1)
        return -1;
      let escaped = cx.char(start + 1);
      for (let i = 0; i < Escapable.length; i++)
        if (Escapable.charCodeAt(i) == escaped)
          return cx.append(elt(Type.Escape, start, start + 2));
      return -1;
    },
    Entity(cx, next, start) {
      if (next != 38)
        return -1;
      let m = /^(?:#\d+|#x[a-f\d]+|\w+);/i.exec(cx.slice(start + 1, start + 31));
      return m ? cx.append(elt(Type.Entity, start, start + 1 + m[0].length)) : -1;
    },
    InlineCode(cx, next, start) {
      if (next != 96 || start && cx.char(start - 1) == 96)
        return -1;
      let pos = start + 1;
      while (pos < cx.end && cx.char(pos) == 96)
        pos++;
      let size = pos - start, curSize = 0;
      for (; pos < cx.end; pos++) {
        if (cx.char(pos) == 96) {
          curSize++;
          if (curSize == size && cx.char(pos + 1) != 96)
            return cx.append(elt(Type.InlineCode, start, pos + 1, [
              elt(Type.CodeMark, start, start + size),
              elt(Type.CodeMark, pos + 1 - size, pos + 1)
            ]));
        } else {
          curSize = 0;
        }
      }
      return -1;
    },
    HTMLTag(cx, next, start) {
      if (next != 60 || start == cx.end - 1)
        return -1;
      let after = cx.slice(start + 1, cx.end);
      let url = /^(?:[a-z][-\w+.]+:[^\s>]+|[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)*)>/i.exec(after);
      if (url) {
        return cx.append(elt(Type.Autolink, start, start + 1 + url[0].length, [
          elt(Type.LinkMark, start, start + 1),
          // url[0] includes the closing bracket, so exclude it from this slice
          elt(Type.URL, start + 1, start + url[0].length),
          elt(Type.LinkMark, start + url[0].length, start + 1 + url[0].length)
        ]));
      }
      let comment2 = /^!--(?:-?>|[^]*?-->)/.exec(after);
      if (comment2)
        return cx.append(elt(Type.Comment, start, start + 1 + comment2[0].length));
      let procInst = /^\?[^]*?\?>/.exec(after);
      if (procInst)
        return cx.append(elt(Type.ProcessingInstruction, start, start + 1 + procInst[0].length));
      let m = /^(?:![A-Z][^]*?>|!\[CDATA\[[^]*?\]\]>|\/[a-zA-Z][\w-]*\s*>|[a-zA-Z][\w-]*(\s+[a-zA-Z:_][\w-.:]*(?:\s*=\s*(?:[^\s"'=<>`]+|'[^']*'|"[^"]*"))?)*\s*\/?>)/.exec(after);
      if (!m)
        return -1;
      return cx.append(elt(Type.HTMLTag, start, start + 1 + m[0].length));
    },
    Emphasis(cx, next, start) {
      if (next != 95 && next != 42)
        return -1;
      let pos = start + 1;
      while (cx.char(pos) == next)
        pos++;
      let before = cx.slice(start - 1, start), after = cx.slice(pos, pos + 1);
      let pBefore = Punctuation.test(before), pAfter = Punctuation.test(after);
      let sBefore = /\s|^$/.test(before), sAfter = /\s|^$/.test(after);
      let leftFlanking = !sAfter && (!pAfter || sBefore || pBefore);
      let rightFlanking = !sBefore && (!pBefore || sAfter || pAfter);
      let canOpen = leftFlanking && (next == 42 || !rightFlanking || pBefore);
      let canClose = rightFlanking && (next == 42 || !leftFlanking || pAfter);
      return cx.append(new InlineDelimiter(next == 95 ? EmphasisUnderscore : EmphasisAsterisk, start, pos, (canOpen ? 1 : 0) | (canClose ? 2 : 0)));
    },
    HardBreak(cx, next, start) {
      if (next == 92 && cx.char(start + 1) == 10)
        return cx.append(elt(Type.HardBreak, start, start + 2));
      if (next == 32) {
        let pos = start + 1;
        while (cx.char(pos) == 32)
          pos++;
        if (cx.char(pos) == 10 && pos >= start + 2)
          return cx.append(elt(Type.HardBreak, start, pos + 1));
      }
      return -1;
    },
    Link(cx, next, start) {
      return next == 91 ? cx.append(new InlineDelimiter(
        LinkStart,
        start,
        start + 1,
        1
        /* Mark.Open */
      )) : -1;
    },
    Image(cx, next, start) {
      return next == 33 && cx.char(start + 1) == 91 ? cx.append(new InlineDelimiter(
        ImageStart,
        start,
        start + 2,
        1
        /* Mark.Open */
      )) : -1;
    },
    LinkEnd(cx, next, start) {
      if (next != 93)
        return -1;
      for (let i = cx.parts.length - 1; i >= 0; i--) {
        let part = cx.parts[i];
        if (part instanceof InlineDelimiter && (part.type == LinkStart || part.type == ImageStart)) {
          if (!part.side || cx.skipSpace(part.to) == start && !/[(\[]/.test(cx.slice(start + 1, start + 2))) {
            cx.parts[i] = null;
            return -1;
          }
          let content2 = cx.takeContent(i);
          let link = cx.parts[i] = finishLink(cx, content2, part.type == LinkStart ? Type.Link : Type.Image, part.from, start + 1);
          if (part.type == LinkStart)
            for (let j = 0; j < i; j++) {
              let p = cx.parts[j];
              if (p instanceof InlineDelimiter && p.type == LinkStart)
                p.side = 0;
            }
          return link.to;
        }
      }
      return -1;
    }
  };
  function finishLink(cx, content2, type, start, startPos) {
    let { text } = cx, next = cx.char(startPos), endPos = startPos;
    content2.unshift(elt(Type.LinkMark, start, start + (type == Type.Image ? 2 : 1)));
    content2.push(elt(Type.LinkMark, startPos - 1, startPos));
    if (next == 40) {
      let pos = cx.skipSpace(startPos + 1);
      let dest = parseURL(text, pos - cx.offset, cx.offset), title;
      if (dest) {
        pos = cx.skipSpace(dest.to);
        if (pos != dest.to) {
          title = parseLinkTitle(text, pos - cx.offset, cx.offset);
          if (title)
            pos = cx.skipSpace(title.to);
        }
      }
      if (cx.char(pos) == 41) {
        content2.push(elt(Type.LinkMark, startPos, startPos + 1));
        endPos = pos + 1;
        if (dest)
          content2.push(dest);
        if (title)
          content2.push(title);
        content2.push(elt(Type.LinkMark, pos, endPos));
      }
    } else if (next == 91) {
      let label = parseLinkLabel(text, startPos - cx.offset, cx.offset, false);
      if (label) {
        content2.push(label);
        endPos = label.to;
      }
    }
    return elt(type, start, endPos, content2);
  }
  function parseURL(text, start, offset) {
    let next = text.charCodeAt(start);
    if (next == 60) {
      for (let pos = start + 1, esc = false; pos < text.length; pos++) {
        let ch = text.charCodeAt(pos);
        if (ch == 62 && !esc)
          return elt(Type.URL, start + offset, pos + 1 + offset);
        if (ch == 60 && !esc || ch == 10)
          return false;
        esc = !esc && ch == 92;
      }
      return null;
    } else {
      let depth = 0, pos = start;
      for (let escaped = false; pos < text.length; pos++) {
        let ch = text.charCodeAt(pos);
        if (space(ch)) {
          break;
        } else if (escaped) {
          escaped = false;
        } else if (ch == 40) {
          depth++;
        } else if (ch == 41) {
          if (!depth)
            break;
          depth--;
        } else if (ch == 92) {
          escaped = true;
        }
      }
      return pos > start ? elt(Type.URL, start + offset, pos + offset) : pos == text.length ? null : false;
    }
  }
  function parseLinkTitle(text, start, offset) {
    let next = text.charCodeAt(start);
    if (next != 39 && next != 34 && next != 40)
      return false;
    let end = next == 40 ? 41 : next;
    for (let pos = start + 1, escaped = false; pos < text.length; pos++) {
      let ch = text.charCodeAt(pos);
      if (escaped)
        escaped = false;
      else if (ch == end)
        return elt(Type.LinkTitle, start + offset, pos + 1 + offset);
      else if (ch == 92)
        escaped = true;
    }
    return null;
  }
  function parseLinkLabel(text, start, offset, requireNonWS) {
    for (let escaped = false, pos = start + 1, end = Math.min(text.length, pos + 1e3); pos < end; pos++) {
      let ch = text.charCodeAt(pos);
      if (escaped)
        escaped = false;
      else if (ch == 93)
        return requireNonWS ? false : elt(Type.LinkLabel, start + offset, pos + 1 + offset);
      else {
        if (requireNonWS && !space(ch))
          requireNonWS = false;
        if (ch == 91)
          return false;
        else if (ch == 92)
          escaped = true;
      }
    }
    return null;
  }
  var InlineContext = class {
    /**
    @internal
    */
    constructor(parser2, text, offset) {
      this.parser = parser2;
      this.text = text;
      this.offset = offset;
      this.parts = [];
    }
    /**
    Get the character code at the given (document-relative)
    position.
    */
    char(pos) {
      return pos >= this.end ? -1 : this.text.charCodeAt(pos - this.offset);
    }
    /**
    The position of the end of this inline section.
    */
    get end() {
      return this.offset + this.text.length;
    }
    /**
    Get a substring of this inline section. Again uses
    document-relative positions.
    */
    slice(from, to) {
      return this.text.slice(from - this.offset, to - this.offset);
    }
    /**
    @internal
    */
    append(elt2) {
      this.parts.push(elt2);
      return elt2.to;
    }
    /**
    Add a [delimiter](#DelimiterType) at this given position. `open`
    and `close` indicate whether this delimiter is opening, closing,
    or both. Returns the end of the delimiter, for convenient
    returning from [parse functions](#InlineParser.parse).
    */
    addDelimiter(type, from, to, open, close) {
      return this.append(new InlineDelimiter(type, from, to, (open ? 1 : 0) | (close ? 2 : 0)));
    }
    /**
    Returns true when there is an unmatched link or image opening
    token before the current position.
    */
    get hasOpenLink() {
      for (let i = this.parts.length - 1; i >= 0; i--) {
        let part = this.parts[i];
        if (part instanceof InlineDelimiter && (part.type == LinkStart || part.type == ImageStart))
          return true;
      }
      return false;
    }
    /**
    Add an inline element. Returns the end of the element.
    */
    addElement(elt2) {
      return this.append(elt2);
    }
    /**
    Resolve markers between this.parts.length and from, wrapping matched markers in the
    appropriate node and updating the content of this.parts. @internal
    */
    resolveMarkers(from) {
      for (let i = from; i < this.parts.length; i++) {
        let close = this.parts[i];
        if (!(close instanceof InlineDelimiter && close.type.resolve && close.side & 2))
          continue;
        let emp = close.type == EmphasisUnderscore || close.type == EmphasisAsterisk;
        let closeSize = close.to - close.from;
        let open, j = i - 1;
        for (; j >= from; j--) {
          let part = this.parts[j];
          if (part instanceof InlineDelimiter && part.side & 1 && part.type == close.type && // Ignore emphasis delimiters where the character count doesn't match
          !(emp && (close.side & 1 || part.side & 2) && (part.size + close.size) % 3 == 0 && (part.size % 3 || close.size % 3))) {
            open = part;
            break;
          }
        }
        if (!open)
          continue;
        let type = close.type.resolve, content2 = [];
        let start = open.from, end = close.to;
        if (emp) {
          let size = Math.min(2, open.to - open.from, closeSize);
          start = open.to - size;
          end = close.from + size;
          type = size == 1 ? "Emphasis" : "StrongEmphasis";
        }
        if (open.type.mark)
          content2.push(this.elt(open.type.mark, start, open.to));
        for (let k = j + 1; k < i; k++) {
          if (this.parts[k] instanceof Element)
            content2.push(this.parts[k]);
          this.parts[k] = null;
        }
        if (close.type.mark)
          content2.push(this.elt(close.type.mark, close.from, end));
        let element = this.elt(type, start, end, content2);
        this.parts[j] = emp && open.from != start ? new InlineDelimiter(open.type, open.from, start, open.side, open.size) : null;
        let keep = this.parts[i] = emp && close.to != end ? new InlineDelimiter(close.type, end, close.to, close.side, close.size) : null;
        if (keep)
          this.parts.splice(i, 0, element);
        else
          this.parts[i] = element;
      }
      let result = [];
      for (let i = from; i < this.parts.length; i++) {
        let part = this.parts[i];
        if (part instanceof Element)
          result.push(part);
      }
      return result;
    }
    /**
    Find an opening delimiter of the given type. Returns `null` if
    no delimiter is found, or an index that can be passed to
    [`takeContent`](#InlineContext.takeContent) otherwise.
    */
    findOpeningDelimiter(type) {
      for (let i = this.parts.length - 1; i >= 0; i--) {
        let part = this.parts[i];
        if (part instanceof InlineDelimiter && part.type == type && part.side & 1)
          return i;
      }
      return null;
    }
    /**
    Remove all inline elements and delimiters starting from the
    given index (which you should get from
    [`findOpeningDelimiter`](#InlineContext.findOpeningDelimiter),
    resolve delimiters inside of them, and return them as an array
    of elements.
    */
    takeContent(startIndex) {
      let content2 = this.resolveMarkers(startIndex);
      this.parts.length = startIndex;
      return content2;
    }
    /**
    Return the delimiter at the given index. Mostly useful to get
    additional info out of a delimiter index returned by
    [`findOpeningDelimiter`](#InlineContext.findOpeningDelimiter).
    Returns null if there is no delimiter at this index.
    */
    getDelimiterAt(index) {
      let part = this.parts[index];
      return part instanceof InlineDelimiter ? part : null;
    }
    /**
    Skip space after the given (document) position, returning either
    the position of the next non-space character or the end of the
    section.
    */
    skipSpace(from) {
      return skipSpace(this.text, from - this.offset) + this.offset;
    }
    elt(type, from, to, children) {
      if (typeof type == "string")
        return elt(this.parser.getNodeType(type), from, to, children);
      return new TreeElement(type, from);
    }
  };
  InlineContext.linkStart = LinkStart;
  InlineContext.imageStart = ImageStart;
  InlineContext.emphasisAsterisk = EmphasisAsterisk;
  InlineContext.emphasisUnderscore = EmphasisUnderscore;
  function injectMarks(elements, marks) {
    if (!marks.length)
      return elements;
    if (!elements.length)
      return marks;
    let elts = elements.slice(), eI = 0;
    for (let mark of marks) {
      while (eI < elts.length && elts[eI].to < mark.to)
        eI++;
      if (eI < elts.length && elts[eI].from < mark.from) {
        let e = elts[eI];
        if (e instanceof Element)
          elts[eI] = new Element(e.type, e.from, e.to, injectMarks(e.children, [mark]));
      } else {
        elts.splice(eI++, 0, mark);
      }
    }
    return elts;
  }
  function findBlankLine(from, to, input) {
    for (let pos = to, inBlank = false; pos > from; ) {
      let start = Math.max(from, pos - 256);
      let chunk = input.read(start, pos);
      for (let i = chunk.length - 1; i >= 0; i--) {
        let ch = chunk.charCodeAt(i);
        if (ch == 10) {
          if (inBlank)
            return start + i;
          inBlank = true;
        } else if (!space(ch) && ch != 62) {
          inBlank = false;
        }
      }
      pos = start;
    }
    return from;
  }
  var NotLast = [Type.CodeBlock, Type.ListItem, Type.OrderedList, Type.BulletList];
  var FragmentCursor = class {
    constructor(fragments, input) {
      this.fragments = fragments;
      this.input = input;
      this.i = 0;
      this.fragment = null;
      this.fragmentEnd = -1;
      this.cursor = null;
      if (fragments.length)
        this.fragment = fragments[this.i++];
    }
    nextFragment() {
      this.fragment = this.i < this.fragments.length ? this.fragments[this.i++] : null;
      this.cursor = null;
      this.fragmentEnd = -1;
    }
    moveTo(pos, lineStart) {
      while (this.fragment && this.fragment.to <= pos)
        this.nextFragment();
      if (!this.fragment || this.fragment.from > (pos ? pos - 1 : 0))
        return false;
      if (this.fragmentEnd < 0)
        this.fragmentEnd = this.fragment.openEnd ? findBlankLine(this.fragment.from, this.fragment.to, this.input) : this.fragment.to;
      let c = this.cursor;
      if (!c) {
        c = this.cursor = this.fragment.tree.cursor(IterMode.IncludeAnonymous | IterMode.IgnoreMounts);
        c.firstChild();
      }
      let rPos = pos + this.fragment.offset;
      while (c.to <= rPos)
        if (!c.parent())
          return false;
      for (; ; ) {
        if (c.from >= rPos)
          return this.fragment.from <= lineStart;
        if (!c.childAfter(rPos))
          return false;
      }
    }
    matches(hash) {
      let tree = this.cursor.tree;
      while (tree && tree.type.isAnonymous && tree.children[0] instanceof Tree)
        tree = tree.children[0];
      return tree && tree.prop(NodeProp.contextHash) == hash;
    }
    takeNodes(cx) {
      let cur = this.cursor, off = this.fragment.offset, fragEnd = this.fragmentEnd - (this.fragment.openEnd ? 1 : 0);
      let start = cx.absoluteLineStart, end = start, blockI = cx.block.children.length;
      let maxAnonSize = cx.lineStart - cx.block.from >> 2;
      let prevEnd = end, prevI = blockI;
      scan: for (; ; ) {
        if (cur.to - off > Math.min(fragEnd, cx.to) || cur.type.isAnonymous && cur.tree && (cur.to - cur.from > maxAnonSize || !canStopAfterLastChild(cur.tree))) {
          if (cur.type.isAnonymous && cur.firstChild())
            continue;
          break;
        }
        let pos = toRelative(cur.from - off, cx.ranges);
        if (cur.to - off <= cx.ranges[cx.rangeI].to) {
          cx.addNode(cur.tree, pos);
        } else {
          let dummy = new Tree(cx.parser.nodeSet.types[Type.Paragraph], [], [], 0, cx.block.hashProp);
          cx.reusePlaceholders.set(dummy, cur.tree);
          cx.addNode(dummy, pos);
        }
        if (cur.type.isAnonymous || cur.type.is("Block")) {
          if (cur.type.isAnonymous || NotLast.indexOf(cur.type.id) < 0) {
            end = prevEnd = cur.to - off;
            blockI = prevI = cx.block.children.length;
          } else {
            end = prevEnd;
            blockI = prevI;
            if (cur.type.id == Type.ListItem) {
              prevEnd = cur.to - off;
              prevI = cx.block.children.length;
            }
          }
        }
        for (; ; ) {
          if (cur.nextSibling())
            continue scan;
          if (!cur.parent() || !cur.type.isAnonymous)
            break scan;
        }
      }
      while (cx.block.children.length > blockI) {
        cx.block.children.pop();
        cx.block.positions.pop();
      }
      return end - start;
    }
  };
  function canStopAfterLastChild(tree) {
    while (tree.type.isAnonymous) {
      let last = tree.children[tree.children.length - 1];
      if (last instanceof Tree)
        tree = last;
      else
        return false;
    }
    return tree.type.is("Block") && NotLast.indexOf(tree.type.id) < 0;
  }
  function toRelative(abs, ranges) {
    let pos = abs;
    for (let i = 1; i < ranges.length; i++) {
      let gapFrom = ranges[i - 1].to, gapTo = ranges[i].from;
      if (gapFrom < abs)
        pos -= gapTo - gapFrom;
    }
    return pos;
  }
  var markdownHighlighting = styleTags({
    "Blockquote/...": tags.quote,
    HorizontalRule: tags.contentSeparator,
    "ATXHeading1/... SetextHeading1/...": tags.heading1,
    "ATXHeading2/... SetextHeading2/...": tags.heading2,
    "ATXHeading3/...": tags.heading3,
    "ATXHeading4/...": tags.heading4,
    "ATXHeading5/...": tags.heading5,
    "ATXHeading6/...": tags.heading6,
    "Comment CommentBlock": tags.comment,
    Escape: tags.escape,
    Entity: tags.character,
    "Emphasis/...": tags.emphasis,
    "StrongEmphasis/...": tags.strong,
    "Link/... Image/...": tags.link,
    "OrderedList/... BulletList/...": tags.list,
    "BlockQuote/...": tags.quote,
    "InlineCode CodeText": tags.monospace,
    "URL Autolink": tags.url,
    "HeaderMark HardBreak QuoteMark ListMark LinkMark EmphasisMark CodeMark": tags.processingInstruction,
    "CodeInfo LinkLabel": tags.labelName,
    LinkTitle: tags.string,
    Paragraph: tags.content
  });
  var parser = new MarkdownParser(new NodeSet(nodeTypes).extend(markdownHighlighting), Object.keys(DefaultBlockParsers).map((n) => DefaultBlockParsers[n]), Object.keys(DefaultBlockParsers).map((n) => DefaultLeafBlocks[n]), Object.keys(DefaultBlockParsers), DefaultEndLeaf, DefaultSkipMarkup, Object.keys(DefaultInline).map((n) => DefaultInline[n]), Object.keys(DefaultInline), []);
  var StrikethroughDelim = { resolve: "Strikethrough", mark: "StrikethroughMark" };
  var Strikethrough = {
    defineNodes: [{
      name: "Strikethrough",
      style: { "Strikethrough/...": tags.strikethrough }
    }, {
      name: "StrikethroughMark",
      style: tags.processingInstruction
    }],
    parseInline: [{
      name: "Strikethrough",
      parse(cx, next, pos) {
        if (next != 126 || cx.char(pos + 1) != 126 || cx.char(pos + 2) == 126)
          return -1;
        let before = cx.slice(pos - 1, pos), after = cx.slice(pos + 2, pos + 3);
        let sBefore = /\s|^$/.test(before), sAfter = /\s|^$/.test(after);
        let pBefore = Punctuation.test(before), pAfter = Punctuation.test(after);
        return cx.addDelimiter(StrikethroughDelim, pos, pos + 2, !sAfter && (!pAfter || sBefore || pBefore), !sBefore && (!pBefore || sAfter || pAfter));
      },
      after: "Emphasis"
    }]
  };
  function parseRow(cx, line, startI = 0, elts, offset = 0) {
    let count = 0, first = true, cellStart = -1, cellEnd = -1, esc = false;
    let parseCell = () => {
      elts.push(cx.elt("TableCell", offset + cellStart, offset + cellEnd, cx.parser.parseInline(line.slice(cellStart, cellEnd), offset + cellStart)));
    };
    for (let i = startI; i < line.length; i++) {
      let next = line.charCodeAt(i);
      if (next == 124 && !esc) {
        if (!first || cellStart > -1)
          count++;
        first = false;
        if (elts) {
          if (cellStart > -1)
            parseCell();
          elts.push(cx.elt("TableDelimiter", i + offset, i + offset + 1));
        }
        cellStart = cellEnd = -1;
      } else if (esc || next != 32 && next != 9) {
        if (cellStart < 0)
          cellStart = i;
        cellEnd = i + 1;
      }
      esc = !esc && next == 92;
    }
    if (cellStart > -1) {
      count++;
      if (elts)
        parseCell();
    }
    return count;
  }
  function hasPipe(str, start) {
    for (let i = start; i < str.length; i++) {
      let next = str.charCodeAt(i);
      if (next == 124)
        return true;
      if (next == 92)
        i++;
    }
    return false;
  }
  var delimiterLine = /^(?:\s*>)*(?:\s*\|)?(\s*:?-+:?\s*\|)+(\s*:?-+:?\s*)?$/;
  var TableParser = class {
    constructor() {
      this.rows = null;
    }
    nextLine(cx, line, leaf) {
      if (this.rows == null) {
        this.rows = false;
        let lineText;
        if ((line.next == 45 || line.next == 58 || line.next == 124) && delimiterLine.test(lineText = line.text.slice(line.pos))) {
          let firstRow = [], firstCount = parseRow(cx, leaf.content, 0, firstRow, leaf.start);
          if (firstCount == parseRow(cx, lineText, 0))
            this.rows = [
              cx.elt("TableHeader", leaf.start, leaf.start + leaf.content.length, firstRow),
              cx.elt("TableDelimiter", cx.lineStart + line.pos, cx.lineStart + line.text.length)
            ];
        }
      } else if (this.rows) {
        let content2 = [];
        parseRow(cx, line.text, line.pos, content2, cx.lineStart);
        this.rows.push(cx.elt("TableRow", cx.lineStart + line.pos, cx.lineStart + line.text.length, content2));
      }
      return false;
    }
    finish(cx, leaf) {
      if (!this.rows)
        return false;
      cx.addLeafElement(leaf, cx.elt("Table", leaf.start, leaf.start + leaf.content.length, this.rows));
      return true;
    }
  };
  var Table = {
    defineNodes: [
      { name: "Table", block: true },
      { name: "TableHeader", style: { "TableHeader/...": tags.heading } },
      "TableRow",
      { name: "TableCell", style: tags.content },
      { name: "TableDelimiter", style: tags.processingInstruction }
    ],
    parseBlock: [{
      name: "Table",
      leaf(_, leaf) {
        return hasPipe(leaf.content, 0) ? new TableParser() : null;
      },
      endLeaf(cx, line, leaf) {
        if (leaf.parsers.some((p) => p instanceof TableParser) || !hasPipe(line.text, line.basePos))
          return false;
        let next = cx.peekLine();
        return delimiterLine.test(next) && parseRow(cx, line.text, line.basePos) == parseRow(cx, next, line.basePos);
      },
      before: "SetextHeading"
    }]
  };
  var TaskParser = class {
    nextLine() {
      return false;
    }
    finish(cx, leaf) {
      cx.addLeafElement(leaf, cx.elt("Task", leaf.start, leaf.start + leaf.content.length, [
        cx.elt("TaskMarker", leaf.start, leaf.start + 3),
        ...cx.parser.parseInline(leaf.content.slice(3), leaf.start + 3)
      ]));
      return true;
    }
  };
  var TaskList = {
    defineNodes: [
      { name: "Task", block: true, style: tags.list },
      { name: "TaskMarker", style: tags.atom }
    ],
    parseBlock: [{
      name: "TaskList",
      leaf(cx, leaf) {
        return /^\[[ xX]\][ \t]/.test(leaf.content) && cx.parentType().name == "ListItem" ? new TaskParser() : null;
      },
      after: "SetextHeading"
    }]
  };
  function parseSubSuper(ch, node, mark) {
    return (cx, next, pos) => {
      if (next != ch || cx.char(pos + 1) == ch)
        return -1;
      let elts = [cx.elt(mark, pos, pos + 1)];
      for (let i = pos + 1; i < cx.end; i++) {
        let next2 = cx.char(i);
        if (next2 == ch)
          return cx.addElement(cx.elt(node, pos, i + 1, elts.concat(cx.elt(mark, i, i + 1))));
        if (next2 == 92)
          elts.push(cx.elt("Escape", i, i++ + 2));
        if (space(next2))
          break;
      }
      return -1;
    };
  }
  var Superscript = {
    defineNodes: [
      { name: "Superscript", style: tags.special(tags.content) },
      { name: "SuperscriptMark", style: tags.processingInstruction }
    ],
    parseInline: [{
      name: "Superscript",
      parse: parseSubSuper(94, "Superscript", "SuperscriptMark")
    }]
  };
  var Subscript = {
    defineNodes: [
      { name: "Subscript", style: tags.special(tags.content) },
      { name: "SubscriptMark", style: tags.processingInstruction }
    ],
    parseInline: [{
      name: "Subscript",
      parse: parseSubSuper(126, "Subscript", "SubscriptMark")
    }]
  };
  var Emoji = {
    defineNodes: [{ name: "Emoji", style: tags.character }],
    parseInline: [{
      name: "Emoji",
      parse(cx, next, pos) {
        let match;
        if (next != 58 || !(match = /^[a-zA-Z_0-9]+:/.exec(cx.slice(pos + 1, cx.end))))
          return -1;
        return cx.addElement(cx.elt("Emoji", pos, pos + 1 + match[0].length));
      }
    }]
  };

  // src/tableRows.ts
  var delimiterRow = /^[ \t\r:|-]+$/;
  var delimiter = /^:?-+:?$/;
  function isBelowHeader(row, above) {
    if (!delimiterRow.test(row)) {
      return false;
    }
    const cells = cellsIn(row);
    return cells.length === cellsIn(above).length && cells.every((cell) => delimiter.test(cell));
  }
  function cellsIn(row) {
    const cells = row.replaceAll(/\\./g, "..").split("|").map((cell) => cell.trim());
    const from = cells.length > 1 && cells[0] === "" ? 1 : 0;
    const to = cells.length > 1 && cells.at(-1) === "" ? -1 : cells.length;
    return cells.slice(from, to);
  }

  // src/contentParser.ts
  var lessThan = "<".charCodeAt(0);
  var backtick = "`".charCodeAt(0);
  var backslash = "\\".charCodeAt(0);
  var tilde = "~".charCodeAt(0);
  var greaterThan = ">".charCodeAt(0);
  var strikethrough = { resolve: "Strikethrough", mark: "StrikethroughMark" };
  var noLists = { stack: [] };
  var addressInBrackets = /^<(?:[a-z][a-z\d+.-]{1,31}:[^\s<>]*|[\w.!#$%&'*+/=?^`{|}~-]+@[\w.-]+)>/i;
  var itemMarker = /^(?:\d{1,9}[.)]|[-*+])(?:[ \t\r]|$)/;
  var widestIndent = 3;
  var box = /^\[[ xX]\](?=[ \t\r]|$)/;
  var markerBeforeWords = /(?:^|[ \t>])(?:\d{1,9}[.)]|[-*+])$/;
  var underlineOfHeading = /^(?:=+|-+)[ \t\r]*$/;
  var emptyItem = /^[ \t]*(?:\d{1,9}[.)]|[-*+])[ \t\r]*\n$/;
  function endsAt(text, endsParagraph) {
    const line = { next: text.charCodeAt(0), text, pos: 0, skipSpace: (from) => from };
    return endsParagraph(noLists, line);
  }
  function withParagraphEnds(parser2) {
    const { endLeafBlock } = parser2;
    const isForLists = (rule) => endsAt("- a", rule) || endsAt("1. a", rule);
    return Object.assign(parser2, {
      endLeafBlock: endLeafBlock.filter((rule) => !endsAt("<div>", rule)).map((rule) => isForLists(rule) ? (_, line) => rule(noLists, line) : rule)
    });
  }
  function moveIntoQuote(line, marker, column) {
    const hasSpace = " 	".includes(line.text.charAt(marker + 1)) && marker + 1 < line.text.length;
    line.moveBase(marker + (hasSpace ? 2 : 1));
    line.baseIndent = column + (hasSpace ? 2 : 1);
  }
  function withBlockContinuations(parser2) {
    const { skipContextMarkup } = parser2;
    const typeOf = (block) => parser2.nodeSet.types.find(({ name: name2 }) => name2 === block)?.id ?? -1;
    const quote = typeOf("Blockquote");
    const item = typeOf("ListItem");
    const continuesQuote = (block, context, line) => {
      const { pos, indent } = line;
      const goesOn = indent <= line.baseIndent + widestIndent && skipContextMarkup[quote]?.(block, context, line) === true;
      if (goesOn) {
        moveIntoQuote(line, pos, indent);
      }
      return goesOn;
    };
    const continuesItem = (block, context, line) => {
      if (block.isContinued !== true) {
        block.isContinued = true;
        block.blank ||= emptyItem.test(context.input.read(block.from, context.lineStart));
      }
      return skipContextMarkup[item]?.(block, context, line) === true;
    };
    return Object.assign(parser2, {
      skipContextMarkup: { ...skipContextMarkup, [quote]: continuesQuote, [item]: continuesItem }
    });
  }
  function boxAndWords(context, { start, content: content2 }) {
    const wordsStart = "[ ]".length;
    return [
      context.elt("TaskMarker", start, start + wordsStart),
      ...context.parser.parseInline(content2.slice(wordsStart), start + wordsStart)
    ];
  }
  var taskParser = {
    nextLine(context, line, leaf) {
      const underline = underlineOfHeading.exec(line.text.slice(line.pos))?.[0];
      const isInItem = line.depth >= context.depth;
      if (underline === void 0 || !isInItem || line.indent > line.baseIndent + widestIndent) {
        return false;
      }
      const start = context.lineStart + line.pos;
      const end = start + underline.length;
      const heading2 = underline.startsWith("=") ? "SetextHeading1" : "SetextHeading2";
      const markers4 = [...line.markers];
      context.nextLine();
      context.addLeafElement(
        leaf,
        context.elt(heading2, leaf.start, end, [
          ...boxAndWords(context, leaf),
          ...markers4,
          context.elt("HeaderMark", start, end)
        ])
      );
      return true;
    },
    finish(context, leaf) {
      const { start, content: content2 } = leaf;
      context.addLeafElement(
        leaf,
        context.elt("Paragraph", start, start + content2.length, boxAndWords(context, leaf))
      );
      return true;
    }
  };
  var divider = /^-{3,}[ \t\r]*$/;
  var TableEnd = class {
    above;
    hasTable = false;
    constructor(firstLine) {
      this.above = firstLine;
    }
    nextLine(context, line, leaf) {
      const words = line.text.slice(line.pos);
      const canBeRow = line.depth >= context.depth && line.indent <= line.baseIndent + widestIndent;
      if (!this.hasTable) {
        this.hasTable = canBeRow && isBelowHeader(words, this.above);
        this.above = words;
        return false;
      }
      if (canBeRow && !itemMarker.test(words) && !divider.test(words)) {
        return false;
      }
      const { start, content: content2 } = leaf;
      const children = context.parser.parseInline(content2, start);
      context.addLeafElement(leaf, context.elt("Paragraph", start, start + content2.length, children));
      return true;
    }
    finish() {
      return false;
    }
  };
  function isAfterEscapedBacktick(context, position) {
    if (context.char(position - 1) !== backtick) {
      return false;
    }
    let start = position - 1;
    while (start > context.offset && context.char(start - 1) === backslash) {
      start -= 1;
    }
    return (position - 1 - start) % 2 === 1;
  }
  function countOf(character, context, position) {
    let end = position;
    while (context.char(end) === character) {
      end += 1;
    }
    return end - position;
  }
  var unclosedIn = /* @__PURE__ */ new WeakMap();
  function closingBackticks(context, from, fence) {
    const unclosed = unclosedIn.get(context) ?? /* @__PURE__ */ new Set();
    unclosedIn.set(context, unclosed);
    if (unclosed.has(fence)) {
      return -1;
    }
    let position = from;
    while (position < context.end) {
      const count = countOf(backtick, context, position);
      if (count === fence) {
        return position;
      }
      position += Math.max(count, 1);
    }
    unclosed.add(fence);
    return -1;
  }
  function sidesOf(context, start, end) {
    const before = context.slice(start - 1, start);
    const after = context.slice(end, end + 1);
    const isSpace = (character) => /^\s?$/.test(character);
    const isPunctuation = (character) => /[\p{P}\p{S}]/u.test(character);
    return {
      canOpen: !isSpace(after) && (!isPunctuation(after) || isSpace(before) || isPunctuation(before)),
      canClose: !isSpace(before) && (!isPunctuation(before) || isSpace(after) || isPunctuation(after))
    };
  }
  var contentParser = withBlockContinuations(
    withParagraphEnds(
      parser.configure({
        remove: ["HTMLBlock"],
        defineNodes: ["Strikethrough", "StrikethroughMark", "TaskMarker"],
        parseBlock: [
          {
            name: "TableEnd",
            before: "SetextHeading",
            leaf: (_, { content: content2 }) => box.test(content2) ? null : new TableEnd(content2)
          },
          {
            // The parser's own rule leaves a tab right after the marker to the words, with the wrong indent.
            name: "Blockquote",
            parse(context, line) {
              if (line.next !== greaterThan) {
                return false;
              }
              const { pos, indent } = line;
              const start = context.lineStart + pos;
              context.startComposite("Blockquote", pos);
              context.addElement(context.elt("QuoteMark", start, start + 1));
              moveIntoQuote(line, pos, indent);
              return null;
            }
          },
          {
            // The parser counts a `\r` after a marker and four spaces as one more space, and so starts a code block there.
            name: "BlankAfterMarker",
            before: "IndentedCode",
            parse(context, line) {
              if (line.pos < line.text.length) {
                return false;
              }
              context.nextLine();
              return true;
            }
          },
          {
            // A number other than 1, or a marker without words, cannot end a paragraph beside it. It does start a list below
            // the paragraph of a quote or of a list item that the line is not in, which the parser misses.
            name: "ItemBelowContainer",
            endLeaf: (context, line) => itemMarker.test(line.text.slice(line.pos)) && line.depth < context.depth
          },
          {
            // The parser's own extension also finds a box in the later paragraphs of an item, which GitHub reads as text.
            name: "Task",
            before: "SetextHeading",
            leaf(context, leaf) {
              const { input, lineStart } = context;
              const isTask = box.test(leaf.content) && context.parentType().name === "ListItem" && markerBeforeWords.test(input.read(lineStart, leaf.start).trimEnd());
              return isTask ? taskParser : null;
            }
          }
        ],
        parseInline: [
          {
            // The parser's own extension also finds marks in a row of three tildes, which GitHub reads as text. GitHub
            // also takes a single tilde as a mark, but people write it for "about", as in `~5`.
            name: "Strikethrough",
            after: "Emphasis",
            parse(context, next, position) {
              if (next !== tilde) {
                return -1;
              }
              const end = position + countOf(tilde, context, position);
              if (end - position !== 2) {
                return end;
              }
              const { canOpen, canClose } = sidesOf(context, position, end);
              return context.addDelimiter(strikethrough, position, end, canOpen, canClose);
            }
          },
          {
            // The parser takes no backticks right after another one as the start of code, also when a backslash makes that
            // one text.
            name: "CodeAfterEscapedBacktick",
            before: "InlineCode",
            parse(context, next, position) {
              if (next !== backtick || !isAfterEscapedBacktick(context, position)) {
                return -1;
              }
              const fence = countOf(backtick, context, position);
              const closeStart = closingBackticks(context, position + fence, fence);
              if (closeStart < 0) {
                return -1;
              }
              const end = closeStart + fence;
              return context.addElement(
                context.elt("InlineCode", position, end, [
                  context.elt("CodeMark", position, position + fence),
                  context.elt("CodeMark", closeStart, end)
                ])
              );
            }
          },
          {
            name: "HTMLTag",
            parse(context, next, position) {
              const address = next === lessThan ? addressInBrackets.exec(context.slice(position, context.end))?.[0] : void 0;
              if (address === void 0) {
                return -1;
              }
              const end = position + address.length;
              return context.addElement(
                context.elt("Autolink", position, end, [
                  context.elt("LinkMark", position, position + 1),
                  context.elt("URL", position + 1, end - 1),
                  context.elt("LinkMark", end - 1, end)
                ])
              );
            }
          }
        ]
      })
    )
  );

  // src/contentTree.ts
  var mostPasses = 10;
  var recent = [];
  function contentTree(text) {
    const known = recent.find((one) => one.text === text);
    const latest = known ?? { text, read: readWithEmptyTildes(text) };
    recent = [latest, ...recent.filter((one) => one !== known).slice(0, 1)];
    return latest.read;
  }
  function contentTreeAsShown(text) {
    return readTree(text, contentParser.parse(text), text);
  }
  var wordsAfterTildes = "";
  function noticeTildesAround(text, start, end) {
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const lineEnd2 = text.indexOf("\n", end);
    const [, ...after] = text.slice(end, lineEnd2 < 0 ? text.length : lineEnd2).split("~~");
    const isAround2 = text.slice(lineStart, start).includes("~~");
    wordsAfterTildes = isAround2 ? after.join("~~").trim() : "";
  }
  function forgetTrees() {
    recent = [];
    wordsAfterTildes = "";
  }
  function readWithEmptyTildes(text) {
    let shown2 = text;
    let tree = contentParser.parse(shown2);
    for (let pass = 1; pass < mostPasses; pass += 1) {
      const tildes = emptyTildesIn(tree, text);
      if (tildes === null) {
        break;
      }
      shown2 = `${shown2.slice(0, tildes.from)},,,,${shown2.slice(tildes.to)}`;
      tree = contentParser.parse(shown2);
    }
    return readTree(text, tree, shown2);
  }
  function emptyTildesIn(tree, text) {
    let found = null;
    tree.iterate({
      enter: ({ name: name2, node }) => {
        const [open, close] = name2 === "FencedCode" ? node.getChildren("CodeMark") : [];
        const language = name2 === "FencedCode" ? node.getChild("CodeInfo") : null;
        const isNamed = language !== null && text.slice(language.from, language.to) !== wordsAfterTildes;
        if (open !== void 0 && close === void 0 && !isNamed && text.slice(open.from, open.to) === "~~~~") {
          found ??= { from: open.from, to: open.to };
        }
        return found === null;
      }
    });
    return found;
  }
  function readTree(text, firstTree, firstShown) {
    let shown2 = firstShown;
    let tree = firstTree;
    let brackets = bracketsIn(tree, text);
    let used = /* @__PURE__ */ new Map();
    for (let pass = 1; pass <= mostPasses; pass += 1) {
      let words = linksWithoutAddress(brackets, used);
      if (words.length === 0 || pass === mostPasses) {
        used = withUsed(used, brackets);
        const unused = brackets.definitions.filter(
          ({ label, part }) => used.get(label)?.from !== part.from
        );
        words = [...words, ...unused];
      }
      if (words.length === 0) {
        break;
      }
      shown2 = withCommas(shown2, words);
      tree = contentParser.parse(shown2);
      brackets = bracketsIn(tree, text);
    }
    used = withUsed(used, brackets);
    const uses = usesByLabel(brackets.links);
    const misread = brackets.links.filter(({ label }) => !used.has(label));
    return {
      tree,
      addresses: [...used].map(([label, part]) => ({ ...part, label, uses: uses.get(label) ?? [] })),
      misread: new Set(misread.map(({ part }) => part.from))
    };
  }
  function linksWithoutAddress({ definitions, links }, used) {
    const labels = /* @__PURE__ */ new Set([...used.keys(), ...definitions.map(({ label }) => label)]);
    const words = links.filter(({ label }) => !labels.has(label));
    const settled = words.filter(isSettled(links, labels));
    return settled.length > 0 ? settled : words;
  }
  function withUsed(used, { definitions, links }) {
    const uses = usesByLabel(links);
    const all = new Map(used);
    for (const { label, part } of definitions) {
      if (uses.has(label) && !all.has(label)) {
        all.set(label, part);
      }
    }
    return all;
  }
  function isSettled(links, labels) {
    const hasAddressByEnd = new Map(links.map(({ label, part }) => [part.to, labels.has(label)]));
    return ({ part, wordsLabel }) => {
      const isAfterLink = hasAddressByEnd.get(part.from);
      return isAfterLink === void 0 || !isAfterLink && !labels.has(wordsLabel);
    };
  }
  function bracketsIn(tree, text) {
    const definitions = [];
    const links = [];
    tree.iterate({
      enter: ({ name: name2, node }) => {
        if (name2 === "LinkReference") {
          const { from, to } = node.getChild("LinkLabel") ?? node;
          const part = { from: node.from, to: node.to };
          definitions.push({ part, open: from, close: to - 1, label: labelIn(text, from, to) });
          return false;
        }
        const link = name2 === "Link" || name2 === "Image" ? linkWithoutAddress(node, text) : null;
        if (link !== null) {
          links.push(link);
        }
        return void 0;
      }
    });
    return { definitions, links };
  }
  function linkWithoutAddress(node, text) {
    const marks = node.getChildren("LinkMark");
    const [opening, closing] = marks;
    if (opening === void 0 || closing === void 0) {
      return null;
    }
    const open = opening.to - 1;
    const close = closing.from;
    const part = { from: node.from, to: node.to };
    const wordsLabel = labelIn(text, open, close + 1);
    if (marks.length > 2) {
      return hasRightAddress(node, text) ? null : { part, open, close, label: "", wordsLabel, isShortcut: true };
    }
    const own = node.getChild("LinkLabel");
    const isNamed = own !== null && own.to - own.from > 2;
    return {
      part,
      open,
      close,
      label: isNamed ? labelIn(text, own.from, own.to) : wordsLabel,
      wordsLabel,
      isShortcut: own === null && node.name === "Link"
    };
  }
  function hasRightAddress(node, text) {
    const url = node.getChild("URL");
    return url === null || text[url.from] === "<" || hasPairedParentheses(text.slice(url.from, url.to));
  }
  function hasPairedParentheses(address) {
    let open = 0;
    for (const [character] of address.matchAll(/\\.|[()]/gsu)) {
      open += character === "(" ? 1 : 0;
      open -= character === ")" ? 1 : 0;
      if (open < 0) {
        return false;
      }
    }
    return open === 0;
  }
  function usesByLabel(links) {
    const uses = /* @__PURE__ */ new Map();
    for (const { label, part, isShortcut } of links) {
      if (!isShortcut) {
        const others = uses.get(label) ?? [];
        others.push(part);
        uses.set(label, others);
      }
    }
    return uses;
  }
  function withCommas(text, words) {
    const characters = text.split("");
    for (const { open, close } of words) {
      characters[open] = ",";
      characters[close] = ",";
    }
    return characters.join("");
  }
  function labelIn(text, from, to) {
    return text.slice(from + 1, to - 1).trim().replace(/\s+/g, " ").toLowerCase();
  }

  // src/ranges.ts
  function isFilled({ start, end }) {
    return start < end;
  }
  function overlaps(one, other) {
    return one.start < other.end && other.start < one.end;
  }
  function contains(outer, inner) {
    return outer.start <= inner.start && inner.end <= outer.end;
  }
  function overlapOf(one, other) {
    return { start: Math.max(one.start, other.start), end: Math.min(one.end, other.end) };
  }
  function spanOf(range, others) {
    return others.reduce(
      (span, { start, end }) => ({
        start: Math.min(span.start, start),
        end: Math.max(span.end, end)
      }),
      range
    );
  }
  function cut(range, { start, end }) {
    return [
      { start: range.start, end: Math.min(range.end, start) },
      { start: Math.max(range.start, end), end: range.end }
    ].filter(isFilled);
  }
  function finderOfThoseBeside(ranges) {
    let furthest = 0;
    const furthestEnds = ranges.map(({ end }) => {
      furthest = Math.max(furthest, end);
      return furthest;
    });
    const starts = ranges.map(({ start }) => start);
    return ({ start, end }) => ranges.slice(firstFrom(furthestEnds, start), firstFrom(starts, end + 1));
  }
  function finderOfThoseOver(ranges) {
    const beside = finderOfThoseBeside(ranges);
    return (range) => beside(range).filter((one) => overlaps(one, range));
  }
  function firstFrom(numbers, least) {
    let low = 0;
    let high = numbers.length;
    while (low < high) {
      const middle = low + high >> 1;
      if ((numbers[middle] ?? 0) < least) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    return low;
  }
  function touches(one, other) {
    return one.start <= other.end && other.start <= one.end;
  }

  // src/edits.ts
  function edited(text, edits) {
    let result = "";
    let position = 0;
    for (const edit of edits) {
      result += text.slice(position, edit.start) + edit.text;
      position = edit.end;
    }
    return result + text.slice(position);
  }
  function moverOver(edits) {
    const starts = edits.map(({ start }) => start);
    let shift = 0;
    const shifts = edits.map(({ start, end, text }) => {
      shift += text.length - (end - start);
      return shift;
    });
    return (position) => {
      const count = firstFrom(starts, position);
      const last = edits[count - 1];
      return last === void 0 ? position : Math.max(position, last.end) + (shifts[count - 1] ?? 0);
    };
  }
  function moverAfter(edits) {
    const starts = edits.map(({ start }) => start);
    let shift = 0;
    const shifts = edits.map(({ start, end, text }) => {
      const before = shift;
      shift += text.length - (end - start);
      return { before, after: shift };
    });
    return (position) => {
      let index = firstFrom(starts, position + 1) - 1;
      while (edits[index]?.start === position && edits[index]?.isBehind === true) {
        index -= 1;
      }
      const edit = edits[index];
      const { before, after } = shifts[index] ?? { before: 0, after: 0 };
      return edit !== void 0 && position < edit.end ? edit.start + before + (edit.isBehind === true ? 0 : edit.text.length) : position + after;
    };
  }

  // src/markdownTree.ts
  function characterOf(marker) {
    return marker === "~~" ? "~" : "*";
  }
  var untouchableBlocks = /* @__PURE__ */ new Set(["FencedCode", "CodeBlock", "HorizontalRule"]);
  var atomKinds = {
    Image: "picture",
    InlineCode: "word",
    Entity: "word",
    Autolink: "word",
    Escape: "filler"
  };
  var markersByName = {
    Emphasis: "*",
    StrongEmphasis: "**",
    Strikethrough: "~~"
  };
  var markNames = {
    Link: "LinkMark",
    Emphasis: "EmphasisMark",
    StrongEmphasis: "EmphasisMark",
    Strikethrough: "StrikethroughMark"
  };
  var marksByText = {
    "*": /* @__PURE__ */ new Map(),
    "~": /* @__PURE__ */ new Map()
  };
  function marksOf(text, character = "*") {
    const known = marksByText[character].get(text);
    if (known !== void 0) {
      return known;
    }
    const marks = readMarks(text, character);
    marksByText[character].set(text, marks);
    return marks;
  }
  function forgetMarks() {
    marksByText["*"].clear();
    marksByText["~"].clear();
    forgetTrees();
  }
  function readMarks(text, character) {
    const phrases2 = [];
    const untouchable = [];
    const atoms = [];
    const wrappers = [];
    const others = [];
    const { tree, addresses } = contentTree(text);
    tree.iterate({
      enter: (node) => {
        const range = { start: node.from, end: node.to };
        const marker = markersByName[node.name];
        const atomKind = atomKinds[node.name];
        const phrase = marker === void 0 ? null : markedPhrase(text, node.node, marker, character);
        if (phrase !== null) {
          phrases2.push(phrase);
          return void 0;
        }
        if (node.name !== "EmphasisMark" && node.name !== "StrikethroughMark") {
          others.push({ ...range, name: node.name });
        }
        if (untouchableBlocks.has(node.name) || isHeadingUnderline(node.node)) {
          untouchable.push(range);
          return false;
        }
        if (atomKind !== void 0) {
          atoms.push({ ...range, kind: atomKind });
          return false;
        }
        const words = wrappedWords(node.node);
        if (words !== null) {
          wrappers.push(words);
          atoms.push(
            { start: node.from, end: words.start, kind: "wrapper" },
            { start: words.end, end: node.to, kind: "wrapper" }
          );
        }
        return void 0;
      }
    });
    atoms.sort((one, other) => one.start - other.start);
    return {
      phrases: phrases2,
      untouchable,
      addresses: addresses.map(({ from, to }) => ({ start: from, end: to })),
      atoms,
      wrappers,
      others
    };
  }
  function markedPhrase(text, node, marker, character) {
    const open = node.firstChild;
    const close = node.lastChild;
    if (open === null || close === null || open === close || text[open.from] !== character) {
      return null;
    }
    return {
      marker,
      open: { start: open.from, end: open.to },
      close: { start: close.from, end: close.to }
    };
  }
  function wrappedWords(node) {
    const markName = markNames[node.name];
    if (markName === void 0) {
      return null;
    }
    const [open, close] = node.getChildren(markName);
    return open === void 0 || close === void 0 ? null : { start: open.to, end: close.from };
  }
  function isHeadingUnderline(node) {
    return node.name === "HeaderMark" && node.parent?.name.startsWith("SetextHeading") === true;
  }
  function withoutNewBoxes(after, before) {
    const isBox = ({ name: name2 }) => name2 === "TaskMarker";
    const boxes = new Set(before.filter(isBox).map(({ start }) => start));
    return after.filter((one) => !isBox(one) || boxes.has(one.start));
  }

  // src/lines.ts
  var markerNames = /^(?:ListMark|QuoteMark|HeaderMark|TaskMarker)$/;
  function wordsFinder(text) {
    const ends = new Map(
      marksOf(text).others.filter(({ name: name2 }) => markerNames.test(name2)).map(({ start, end }) => [start, end])
    );
    return (lineStart) => {
      let position = afterSpaces(text, lineStart);
      for (let end = ends.get(position); end !== void 0; end = ends.get(position)) {
        position = afterSpaces(text, end);
      }
      return position;
    };
  }
  function afterSpaces(text, from) {
    let position = from;
    while (/[^\S\n]/.test(text.charAt(position))) {
      position += 1;
    }
    return position;
  }
  function startOfLine(text, position) {
    return position === 0 ? 0 : text.lastIndexOf("\n", position - 1) + 1;
  }
  function endOfLine(text, position) {
    const end = text.indexOf("\n", position);
    return end < 0 ? text.length : end;
  }
  function endOfWordsAbove(text, position) {
    let end = position;
    while (end > 0 && " 	\r\n".includes(text.charAt(end - 1))) {
      end -= 1;
    }
    return end;
  }
  function wordLines(text) {
    const { untouchable } = marksOf(text);
    const startOfWords = wordsFinder(text);
    const lines = [];
    let lineStart = 0;
    for (const line of text.split("\n")) {
      const wordsStart = startOfWords(lineStart);
      if (!untouchable.some((block) => block.start <= wordsStart && wordsStart < block.end)) {
        lines.push({ start: wordsStart, end: lineStart + line.length });
      }
      lineStart += line.length + 1;
    }
    return lines;
  }
  function lineBreakOf(text) {
    return text.includes("\r\n") ? "\r\n" : "\n";
  }
  function endOfWords(text, position) {
    const end = endOfLine(text, position);
    return text[end - 1] === "\r" ? end - 1 : end;
  }
  function lastPosition({ text, start, end }) {
    return end > start && text[end - 1] === "\n" ? end - 1 : end;
  }

  // src/linesPressed.ts
  var few = 8;
  var freeRounds = 8;
  var freeTries = 32;
  function pressedWherePossible(limit, lines, pressAll, failingIn2) {
    const isSpent = spending(limit, freeRounds);
    let kept = lines;
    let least = 0;
    while (kept.length > few) {
      const selection = pressAll(kept);
      if (selection !== null) {
        const pressed = { lines: kept, selection };
        const left = without(lines, kept);
        return left.length > few ? pressed : pressedInHalves(left, limited(limit, pressAll), pressed);
      }
      const failing = failingIn2(kept);
      const [worst] = failing;
      if (worst === void 0) {
        break;
      }
      least = isSpent() ? Math.max(1, least * 2) : 0;
      const from = Math.max(0, Math.min(kept.indexOf(worst), kept.length - least));
      const beside = kept.slice(from, from + least);
      kept = without(kept, [...failing, ...beside]);
    }
    return pressedInHalves(kept, limited(limit, pressAll), null);
  }
  function without(lines, others) {
    const left = new Set(others);
    return lines.filter((line) => !left.has(line));
  }
  function spending({ textLength, mostCharacters: mostCharacters6 }, freeReads) {
    let reads = 0;
    return () => {
      reads += 1;
      return reads > freeReads && reads * textLength > mostCharacters6;
    };
  }
  function limited(limit, pressAll) {
    const isSpent = spending(limit, freeTries);
    return (lines) => isSpent() ? null : pressAll(lines);
  }
  function pressedInHalves(lines, pressAll, before) {
    if (lines.length === 0) {
      return before;
    }
    const all = [...before?.lines ?? [], ...lines].sort((one, other) => one.start - other.start);
    const selection = pressAll(all);
    if (selection !== null) {
      return { lines: all, selection };
    }
    if (lines.length === 1) {
      return before;
    }
    const half = Math.ceil(lines.length / 2);
    const first = pressedInHalves(lines.slice(0, half), pressAll, before);
    return pressedInHalves(lines.slice(half), pressAll, first);
  }

  // src/markedLine.ts
  var quoteMarker = /^[^\S\r\n]*> ?/;
  var spacesBefore = /^[^\S\r\n]*/;
  var markersOfLine = /^(?:(?:[-*+]|#{1,6}|\d{1,9}[.)]) (?:(?:[-*+]|#{1,6}) )*)?/;
  var endsInListMarker = /[-*+.)] $/;
  var boxAfterMarker = /^ {0,3}\[[ xX]\](?:[ \t]+|(?=\r?$))/;
  var taskMarker = /^([^\s#]+ {1,4})\[[ xX]\](?:[ \t]+|$)/;
  var markersAfterMarker = /^(?: {0,3}(?:[-*+]|\d{1,9}[.)]) )*(?: {0,3}#{1,6} )?/;
  var widestGap = 4;
  function markedLine(text, { start, end }) {
    const quotes = [];
    let rest = text.slice(start, end);
    for (let quote = quoteMarker.exec(rest); quote !== null; quote = quoteMarker.exec(rest)) {
      quotes.push(quote[0]);
      rest = rest.slice(quote[0].length);
    }
    const indent = spacesBefore.exec(rest)?.[0] ?? "";
    const marked = rest.slice(indent.length);
    const listed = markersOfLine.exec(marked)?.[0] ?? "";
    const box2 = endsInListMarker.test(listed) ? boxAfterMarker.exec(marked.slice(listed.length)) : null;
    const markers4 = listed + (box2?.[0] ?? "");
    return { start, end, quotes, indent, markers: markers4, words: marked.slice(markers4.length) };
  }
  function withAllMarkers(line) {
    const isInItem = endsInListMarker.test(line.markers);
    const more = isInItem ? markersAfterMarker.exec(line.words)?.[0] ?? "" : "";
    const box2 = boxAfterMarker.exec(line.words.slice(more.length))?.[0] ?? "";
    const added = more + box2;
    return { ...line, markers: line.markers + added, words: line.words.slice(added.length) };
  }
  function startsWithQuote({ markers: markers4, words }) {
    return endsInListMarker.test(markers4) && quoteMarker.test(words);
  }
  function taskMarkerOf(markers4) {
    return `- [${/\[([xX])\]/.exec(markers4)?.[1] ?? " "}] `;
  }
  function markerKind(markers4) {
    if (taskMarker.test(markers4)) {
      return taskMarkerOf("");
    }
    return firstMarker(markers4).replace(/^\d+[.)]/, "1.").replace(/^[*+]/, "-");
  }
  function firstMarker(markers4) {
    return taskMarker.exec(markers4)?.[0] ?? markers4.slice(0, markers4.indexOf(" ") + 1);
  }
  function markerWidth(marker, words) {
    const beforeBox = taskMarker.exec(marker)?.[1];
    if (beforeBox !== void 0) {
      return beforeBox.length;
    }
    const more = words.length - words.replace(/^ +/, "").length;
    return marker.length + (more < widestGap ? more : 0);
  }
  function listMarkerWidths({ markers: markers4, words }) {
    const listed = /^[^#[]*/.exec(markers4)?.[0] ?? "";
    const ends = [...listed.matchAll(/ (?! )/g)].map(({ index }) => index + 1);
    return listed === markers4 && ends.length > 0 ? [...ends.slice(0, -1), markerWidth(listed, words)] : ends;
  }
  function columnIn(line, depth) {
    const before = widthOf(line.quotes.slice(0, depth).join(""));
    return widthOf(spacesIn(line, depth), before);
  }
  function indentedTo(line, depth, column) {
    const spaces = spacesIn(line, depth);
    if (columnIn(line, depth) === column) {
      return line;
    }
    const widened = " ".repeat(column);
    const quote = line.quotes[depth];
    if (quote === void 0) {
      return { ...line, indent: widened };
    }
    const quotes = [...line.quotes];
    quotes[depth] = widened + quote.slice(spaces.length);
    return { ...line, quotes };
  }
  function spacesIn({ quotes, indent }, depth) {
    return spacesBefore.exec(quotes[depth] ?? indent)?.[0] ?? "";
  }
  function widthOf(part, before = 0) {
    let column = before;
    for (const character of part) {
      column += character === "	" ? 4 - column % 4 : 1;
    }
    return column - before;
  }

  // src/tables.ts
  var markersBefore = /^[ \t>]*/;
  function tableIn(text, paragraph) {
    let start = paragraph.start;
    let above = text.slice(start, endOfLine(text, start));
    while (endOfLine(text, start) < paragraph.end) {
      const next = endOfLine(text, start) + 1;
      const row = text.slice(next, endOfLine(text, next)).replace(markersBefore, "");
      if (isBelowHeader(row, above)) {
        return { start: startOfLine(text, start), end: paragraph.end };
      }
      start = next;
      above = row;
    }
    return null;
  }

  // src/codeBlock.ts
  var blank = /^[ \t\r]*$/;
  var blankOrQuoted = /^[ \t\r>]*$/;
  var lists = /* @__PURE__ */ new Set(["Document", "BulletList", "OrderedList"]);
  var markers = /* @__PURE__ */ new Set(["ListMark", "QuoteMark"]);
  var emptyContainer = "Empty";
  var widestGap2 = 4;
  var widestIndent2 = 3;
  var mostCharacters = 1e7;
  function toggleCodeBlock(selection) {
    const { text } = selection;
    const blocks = blocksOf(text);
    const lines = linesWithWords(selection);
    const touched = blocks.leaves.filter((leaf) => touches(leaf, lines));
    if (touched.length > 0 && touched.every(({ name: name2 }) => name2 === "FencedCode")) {
      const pressed = pressedWherePossible(
        { textLength: text.length, mostCharacters },
        touched,
        (some) => withoutFences(selection, blocks, some),
        () => []
      );
      return pressed?.selection ?? selection;
    }
    return withFences(selection, blocks, wholeBlocks(text, blocks, lines, false)) ?? withFences(selection, blocks, wholeBlocks(text, blocks, lines, true)) ?? selection;
  }
  function blocksOf(text) {
    const containers3 = [];
    const leaves = [];
    const phrases2 = [];
    let holders = [];
    let quotes = [];
    let wordsEnd = 0;
    const quoteOf = quoteOfMarkers(text);
    contentTree(text).tree.iterate({
      enter: ({ name: name2, from, to, node }) => {
        if (name2 === "ListMark") {
          wordsEnd = to;
        } else if (name2 === "QuoteMark") {
          const quote = quotes[quoteOf(from, to)];
          if (quote !== void 0) {
            quote.end = to;
          }
        }
        if (lists.has(name2) || markers.has(name2)) {
          return;
        }
        if (name2 === "ListItem" || name2 === "Blockquote") {
          const container = {
            name: `${node.parent?.name} ${name2}`,
            start: from,
            end: from,
            item: name2 === "ListItem" ? itemStart(text, node, holders) : null,
            leavesBefore: leaves.length
          };
          containers3.push(container);
          holders = [...holders, container];
          quotes = name2 === "Blockquote" ? [...quotes, container] : quotes;
        } else if (isBlock(node)) {
          const end = withoutReturn(text, to);
          leaves.push({ name: name2, start: from, end, holders, node });
          wordsEnd = end;
        } else if (name2 !== "HardBreak" && endOfLine(text, from) < to) {
          phrases2.push({ start: from, end: to });
        }
      },
      leave: ({ name: name2, node }) => {
        if (name2 === "ListItem" || name2 === "Blockquote") {
          const [closed] = holders.slice(-1);
          if (closed !== void 0) {
            closed.end = Math.max(closed.end, wordsEnd);
          }
          holders = holders.slice(0, -1);
          quotes = name2 === "Blockquote" ? quotes.slice(0, -1) : quotes;
          if (closed?.leavesBefore === leaves.length) {
            leaves.push({
              name: emptyContainer,
              start: closed.start,
              end: closed.end,
              holders,
              node
            });
          }
          const around = holders.at(-1);
          if (closed !== void 0 && around !== void 0) {
            around.end = Math.max(around.end, closed.end);
          }
        }
      }
    });
    return { text, containers: containers3, leaves, phrases: phrases2 };
  }
  function quoteOfMarkers(text) {
    let last = 0;
    let index = 0;
    return (from, to) => {
      index = last === 0 || text.slice(last, from).includes("\n") ? 0 : index + 1;
      last = to;
      return index;
    };
  }
  function withoutReturn(text, end) {
    return text[end - 1] === "\r" ? end - 1 : end;
  }
  function isBlock({ parent }) {
    return parent !== null && (lists.has(parent.name) || parent.name === "ListItem" || parent.name === "Blockquote");
  }
  function itemStart(text, node, holders) {
    const lineStart = startOfLine(text, node.from);
    const markerEnd = node.getChild("ListMark")?.to ?? node.from;
    const outer = lineStartIn(text, lineStart, holders);
    const outerColumn = outer.column - outer.spare;
    const markerColumn = columnAt(text, markerEnd, outer);
    let words = markerEnd;
    while (words < text.length && " 	".includes(text.charAt(words))) {
      words += 1;
    }
    const marker = { position: markerEnd, column: markerColumn };
    const wordsColumn2 = columnAt(text, words, marker);
    const gap = wordsColumn2 - markerColumn;
    const isEmpty = words === endOfWords(text, words);
    if (gap > 0 && gap <= widestGap2 && !isEmpty) {
      return {
        lineStart,
        words,
        spare: 0,
        column: wordsColumn2,
        width: wordsColumn2 - outerColumn,
        gap
      };
    }
    const first = Math.min(words, markerEnd + 1);
    const column = columnAt(text, first, marker);
    const spare = Math.max(0, column - markerColumn - 1);
    return { lineStart, words: first, spare, column, width: markerColumn + 1 - outerColumn, gap: 1 };
  }
  function columnAt(text, position, from) {
    return from.column + widthOf(text.slice(from.position, position), from.column);
  }
  function lineStartIn(text, lineStart, holders) {
    let position = lineStart;
    let column = 0;
    let spare = 0;
    const step = () => {
      if (spare > 0) {
        spare -= 1;
        return true;
      }
      const character = text.charAt(position);
      if (character !== " " && character !== "	") {
        return false;
      }
      const width = character === "	" ? 4 - column % 4 : 1;
      position += 1;
      column += width;
      spare = width - 1;
      return true;
    };
    const started = lastStartedOn(lineStart, holders);
    const startedItem = holders[started]?.item ?? null;
    if (startedItem !== null) {
      ({ words: position, spare, column } = startedItem);
    }
    for (let depth = started + 1; depth < holders.length; depth += 1) {
      const before = { position, column, spare, depth };
      const item = holders[depth]?.item ?? null;
      if (item !== null) {
        for (let count = 0; count < item.width; count += 1) {
          if (!step()) {
            return before;
          }
        }
      } else {
        for (let count = 0; count < widestIndent2 && step(); count += 1) ;
        if (spare > 0 || text[position] !== ">") {
          return before;
        }
        position += 1;
        column += 1;
        step();
      }
    }
    return { position, column, spare, depth: holders.length };
  }
  function lastStartedOn(lineStart, holders) {
    let index = holders.length - 1;
    while (index >= 0 && holders[index]?.item?.lineStart !== lineStart) {
      index -= 1;
    }
    return index;
  }
  function prefixOf(holders) {
    return holders.map(({ item }) => item === null ? "> " : " ".repeat(item.width)).join("");
  }
  function linesWithWords(selection) {
    const { text, start } = selection;
    const last = lastPosition(selection);
    const lines = { start: startOfLine(text, start), end: endOfWords(text, last) };
    const wordsEnd = endOfWordsAbove(text, lines.end);
    if (wordsEnd <= lines.start) {
      return { start: startOfLine(text, last), end: lines.end };
    }
    const blankStart = /^[ \t\r\n]*/.exec(text.slice(lines.start, wordsEnd))?.[0].length ?? 0;
    return {
      start: startOfLine(text, lines.start + blankStart),
      end: endOfWords(text, wordsEnd)
    };
  }
  function wholeBlocks(text, { containers: containers3, leaves, phrases: phrases2 }, lines, withParagraphs) {
    const partial = new Set(containers3);
    const whole = [
      ...leaves.filter(
        ({ name: name2 }) => name2 !== emptyContainer && (withParagraphs || name2 !== "Paragraph")
      ),
      ...phrases2,
      ...leaves.flatMap((leaf) => leaf.name === "Paragraph" ? tableIn(text, leaf) ?? [] : [])
    ];
    const byStart3 = [...whole, ...containers3].sort((one, other) => one.start - other.start);
    const byEnd = [...byStart3].sort((one, other) => other.end - one.end);
    const heldEnd = endOfHeldLines(text, containers3, lines);
    const grownOver = (range2, blocks) => {
      let { start, end } = range2;
      for (const one of blocks) {
        const current = { start, end };
        const held = { start, end: end === lines.end ? heldEnd : end };
        if (touches(one, current) && !(partial.has(one) && holdsLines(text, one, held))) {
          start = Math.min(start, startOfLine(text, one.start));
          end = Math.max(end, endOfWords(text, one.end));
        }
      }
      return { start, end };
    };
    let range = lines;
    for (; ; ) {
      const next = grownOver(grownOver(range, byStart3), byEnd);
      if (next.start === range.start && next.end === range.end) {
        return range;
      }
      range = next;
    }
  }
  function holdsLines(text, container, lines) {
    return startOfLine(text, container.start) <= lines.start && lines.end <= endOfLine(text, container.end);
  }
  function endOfHeldLines(text, containers3, lines) {
    let { end } = lines;
    while (end > lines.start && blankOrQuoted.test(text.slice(startOfLine(text, end), end))) {
      end = Math.max(lines.start, startOfLine(text, end) - 1);
    }
    const held = { start: lines.start, end };
    const cutsQuote = containers3.some(
      (one) => one.item === null && (holdsLines(text, one, held) && !holdsLines(text, one, lines) || one.start > end && one.start <= lines.end)
    );
    return cutsQuote ? lines.end : end;
  }
  function withFences(selection, blocks, lines) {
    const { text } = selection;
    if (hidesUsedAddress(text, lines)) {
      return null;
    }
    const isEmpty = blankOrQuoted.test(text.slice(lines.start, lines.end)) && !blocks.leaves.some((leaf) => leaf.name !== emptyContainer && touches(leaf, lines));
    const held = { start: lines.start, end: endOfHeldLines(text, blocks.containers, lines) };
    const holders = isEmpty ? holdersOfEmptyLine(text, lines) : blocks.containers.filter((one) => holdsLines(text, one, held));
    const prefix = prefixOf(holders);
    const lineBreak = lineBreakOf(text);
    const fence = fenceFor(text.slice(lines.start, lines.end));
    const edits = [];
    let codeStart = lines.start;
    for (let start = lines.start; start <= lines.end; start = endOfLine(text, start) + 1) {
      const lineStart = lineStartIn(text, start, holders);
      const { position, spare, depth } = lineStart;
      const isFirst = start === lines.start;
      if (isFirst && holders.some(({ item }) => item?.lineStart === start)) {
        const from = spare > 0 ? position - 1 : position;
        const space3 = " 	".includes(text.charAt(from - 1)) ? "" : " ";
        const added = `${space3}${fence}${lineBreak}${prefix}${" ".repeat(spare)}`;
        edits.push({ start: from, end: position, text: added });
        codeStart = position;
        continue;
      }
      if (isFirst) {
        edits.push({ start, end: start, text: `${prefix}${fence}${lineBreak}` });
      }
      const isBlank = blank.test(text.slice(position, endOfLine(text, position)));
      if (depth < holders.length && (isEmpty || !isBlank)) {
        const words = wordsAfterIndent(text, lineStart);
        edits.push({ start, end: words.start, text: prefix + words.spaces });
      }
    }
    const closing = `${lineBreak}${prefix}${fence}`;
    edits.push({ start: lines.end, end: lines.end, text: closing, isBehind: true });
    const result = edited(text, edits);
    const move = moverAfter(edits);
    const after = blocksOf(result);
    const filled = new Set(holders.map(({ start }) => start));
    const expected = blocks.leaves.filter(({ name: name2, start }) => name2 !== emptyContainer || !filled.has(start)).flatMap((leaf) => partsBeside(text, leaf, lines));
    const isRight = after.leaves.length === expected.length + 1 && changedLeaves(expected, blocks, after, move, false).length === 0 && after.leaves.some(
      (leaf) => leaf.name === "FencedCode" && leaf.end === move(lines.end) + closing.length && hasSameHolders(leaf.holders, holders)
    );
    if (!isRight) {
      return null;
    }
    const inLines = (position) => move(Math.min(Math.max(position, codeStart), lines.end));
    return { text: result, start: inLines(selection.start), end: inLines(selection.end) };
  }
  function wordsAfterIndent(text, { position, column, spare }) {
    let start = position;
    while (start < text.length && " 	".includes(text.charAt(start))) {
      start += 1;
    }
    const width = columnAt(text, start, { position, column }) - column + spare;
    return { start, spaces: " ".repeat(width) };
  }
  function hidesUsedAddress(text, lines) {
    return contentTree(text).addresses.some(
      ({ from, to, uses }) => touches({ start: from, end: to }, lines) && uses.some((use) => !contains(lines, { start: use.from, end: use.to }))
    );
  }
  function holdersOfEmptyLine(text, line) {
    const typed = `${text.slice(0, line.end)}x${text.slice(line.end)}`;
    const holders = blocksOf(typed).containers.filter((one) => touches(one, line));
    const { depth } = lineStartIn(typed, line.start, holders);
    const around = blocksOf(text).containers.filter(
      ({ start, end }) => start < line.start && end > line.end
    );
    const goingOn = new Set(around.map(({ start }) => start));
    const found = holders.filter(({ start }, index) => index < depth || goingOn.has(start));
    return around.length > found.length ? around : found;
  }
  function fenceFor(code) {
    const longest = (code.match(/`+/g) ?? []).reduce((most, { length }) => Math.max(most, length), 2);
    return "`".repeat(longest + 1);
  }
  function partsBeside(text, leaf, lines) {
    if (!touches(leaf, lines)) {
      return [leaf];
    }
    const parts = [];
    if (leaf.start < lines.start) {
      parts.push({ ...leaf, end: endOfWords(text, startOfLine(text, lines.start - 1)) });
    }
    if (leaf.end > lines.end) {
      const below = endOfLine(text, lines.end) + 1;
      let { position } = lineStartIn(text, below, leaf.holders);
      while (" 	".includes(text.charAt(position)) && position < leaf.end) {
        position += 1;
      }
      parts.push({ ...leaf, start: position });
    }
    return parts;
  }
  function changedLeaves(leaves, before, after, move, mayGrow) {
    let next = 0;
    return leaves.filter((leaf) => {
      const start = move(leaf.start);
      const end = move(leaf.end);
      while ((after.leaves[next]?.end ?? Infinity) < start) {
        next += 1;
      }
      const found = after.leaves[next];
      const isInPlace = found !== void 0 && (mayGrow && leaf.name === "Paragraph" ? contains(found, { start, end }) && hasSameTable(before.text, leaf, after.text, found, move) && (found.start === start || canStartParagraph(after.text, start, found.holders)) : found.start === start && found.end === end);
      return !isInPlace || found.name !== leaf.name || !hasSameHolders(found.holders, leaf.holders) || mayGrow && !hasSameItems(found.holders, leaf.holders, move);
    });
  }
  function canStartParagraph(text, start, holders) {
    const line = lineStartIn(text, startOfLine(text, start), holders);
    const indent = columnAt(text, start, line) - line.column + line.spare;
    return line.depth === holders.length && indent < 4;
  }
  function hasSameTable(textBefore, before, textAfter, after, move) {
    const words = { start: move(before.start), end: move(before.end) };
    if (words.start === after.start && words.end === after.end) {
      return true;
    }
    const table = tableIn(textAfter, after);
    const own = tableIn(textBefore, before);
    if (table === null || own === null) {
      return own === null && (table === null || !touches(table, words));
    }
    return table.start === startOfLine(textAfter, move(own.start)) && table.end === move(own.end);
  }
  function hasSameItems(after, before, move) {
    return after.every(({ item, start }, index) => {
      const own = before[index];
      return item === null || own !== void 0 && start === move(own.start);
    });
  }
  function hasSameHolders(some, others) {
    return some.length === others.length && some.every(({ name: name2 }, index) => name2 === others[index]?.name);
  }
  function withoutFences(selection, blocks, codes) {
    const { text } = selection;
    const unfenced = codes.map((code, index) => {
      const next = codes[index + 1];
      const isRightAbove = next !== void 0 && isNextLine(text, code.end, next.start);
      return { code, isApartAbove: false, isApartBelow: isRightAbove };
    });
    const pressed = new Set(codes);
    const others = blocks.leaves.filter((leaf) => !pressed.has(leaf));
    const quoteStarts = new Map(
      quotesOf(blocks).map(({ start }) => [startOfLine(text, start), start]).reverse()
    );
    const quotesAbove = new Map(
      quotesOf(blocks).map(({ start, end }) => [endOfLine(text, end), start]).reverse()
    );
    for (; ; ) {
      const edits = unfenced.flatMap((one) => [
        ...blankLineAboveItem(text, one),
        ...editsWithoutFences(text, one)
      ]);
      const result = edited(text, edits);
      const move = moverAfter(edits);
      const after = blocksOf(result);
      const changed2 = changedLeaves(others, blocks, after, move, true);
      const quotesAfter = new Map(
        quotesOf(after).map(({ start, end }) => [start, end])
      );
      const misplaced = [
        ...misplacedIn(text, unfenced, after, move),
        // An empty quoted line of the code can go in the quote above, and is no block of its own there.
        ...unfenced.filter(({ code }) => {
          const above = quotesAbove.get(startOfLine(text, code.start) - 1);
          const end = above === void 0 ? void 0 : quotesAfter.get(move(above));
          return end !== void 0 && end >= movedLines(text, code, move).start;
        })
      ];
      const joined2 = unfenced.filter(({ code }) => {
        const below = quoteStarts.get(endOfLine(text, code.end) + 1);
        return below !== void 0 && !quotesAfter.has(move(below));
      });
      if (changed2.length === 0 && misplaced.length === 0 && joined2.length === 0) {
        const lines = codes.map((code) => movedLines(text, code, move));
        return givesAddress(result, lines) || startsLongerCode(result, after, lines) || isOnlyOpenCode(after, lines) ? null : { text: result, ...selectionOfCode(selection, codes, result, move) };
      }
      if (!keepApart(text, unfenced, changed2, misplaced, joined2)) {
        return null;
      }
    }
  }
  function quotesOf({ containers: containers3 }) {
    return containers3.filter(({ item }) => item === null);
  }
  function movedLines(text, code, move) {
    const lines = codeLines(text, code) ?? { start: code.start, end: code.start };
    return { start: move(lines.start), end: move(lines.end) };
  }
  function misplacedIn(text, unfenced, { leaves }, move) {
    let next = 0;
    return unfenced.filter(({ code }) => {
      const lines = movedLines(text, code, move);
      const inside = lineStartIn(text, codeLines(text, code)?.start ?? code.start, code.holders);
      const wordsStart = codeLines(text, code) === null ? lines.start : move(inside.position);
      while ((leaves[next]?.end ?? Infinity) < lines.start) {
        next += 1;
      }
      for (let index = next; (leaves[index]?.start ?? Infinity) <= lines.end; index += 1) {
        const leaf = leaves[index];
        const holders = leaf?.name === emptyContainer ? [...leaf.holders, leaf] : leaf?.holders ?? [];
        const around = holders.filter(({ start }) => start < wordsStart);
        if (around.length !== code.holders.length) {
          return true;
        }
      }
      return false;
    });
  }
  function givesAddress(text, codes) {
    const isInCode = (range) => codes.some((code) => contains(code, range));
    return contentTree(text).addresses.some(
      ({ from, to, uses }) => isInCode({ start: from, end: withoutReturn(text, to) }) && uses.some((use) => !isInCode({ start: use.from, end: use.to }))
    );
  }
  function startsLongerCode(text, { leaves }, codes) {
    const found = leaves.filter(({ name: name2 }) => name2 === "FencedCode");
    if (codes.some(({ start, end }) => text.slice(start, end).includes("~~~~"))) {
      contentTreeAsShown(text).tree.iterate({
        enter: ({ name: name2, from, to }) => {
          if (name2 === "FencedCode") {
            found.push({ start: from, end: to });
          }
        }
      });
    }
    const starts = codes.map(({ start }) => start);
    return found.some((block) => {
      const code = codes[firstFrom(starts, block.start + 1) - 1];
      return code !== void 0 && block.start <= code.end && code.end < endOfWordsAbove(text, block.end);
    });
  }
  function isOnlyOpenCode({ leaves }, codes) {
    const all = { start: codes[0]?.start ?? 0, end: codes.at(-1)?.end ?? 0 };
    const inside = leaves.filter((leaf) => touches(leaf, all));
    return inside.every(({ name: name2 }) => name2 === "FencedCode") && inside.some((leaf) => !hasClosingFence(leaf));
  }
  function keepApart(text, unfenced, changed2, misplaced, joined2) {
    const around = [...changed2, ...new Set(changed2.flatMap(({ holders }) => holders))];
    const starts = new Set(around.map(({ start }) => startOfLine(text, start)));
    const ends = new Set(around.map(({ end }) => endOfLine(text, end)));
    let isNew = false;
    for (const one of unfenced) {
      const above = startOfLine(text, one.code.start) - 1;
      const wordsAbove = lineStartIn(text, startOfLine(text, above), one.code.holders).position;
      const isBelowWords = above >= 0 && !blank.test(text.slice(wordsAbove, above));
      if (!one.isApartAbove && (ends.has(above) || misplaced.includes(one) && isBelowWords)) {
        one.isApartAbove = true;
        isNew = true;
        continue;
      }
      const isBesideChange = starts.has(endOfLine(text, one.code.end) + 1) || joined2.includes(one);
      if (!one.isApartBelow && isBesideChange) {
        one.isApartBelow = true;
        isNew = true;
      }
    }
    return isNew;
  }
  function isNextLine(text, end, start) {
    return endOfLine(text, end) + 1 === startOfLine(text, start);
  }
  function hasClosingFence({ node }) {
    return node.getChildren("CodeMark").length > 1;
  }
  function isEmptyInItem(text, { holders }, lines) {
    if (holders.every(({ item }) => item === null)) {
      return false;
    }
    for (let line = lines.start; line <= lines.end; line = endOfLine(text, line) + 1) {
      const { position } = lineStartIn(text, line, holders);
      if (!blank.test(text.slice(position, endOfLine(text, line)))) {
        return false;
      }
    }
    return true;
  }
  function codeLines(text, { node, start, end }) {
    const [, close] = node.getChildren("CodeMark");
    const first = endOfLine(text, start) + 1;
    const last = close === void 0 ? endOfWords(text, end) : startOfLine(text, close.from) - 1;
    if (first > last) {
      return null;
    }
    return {
      start: first,
      end: close === void 0 ? last : endOfWords(text, startOfLine(text, last))
    };
  }
  function blankLineAboveItem(text, { code, isApartAbove }) {
    const openLine = startOfLine(text, code.start);
    const first = code.holders.findIndex(({ item }) => item?.lineStart === openLine);
    if (!isApartAbove || first < 0) {
      return [];
    }
    const separator = prefixOf(code.holders.slice(0, first)).trimEnd();
    return [{ start: openLine, end: openLine, text: separator + lineBreakOf(text) }];
  }
  function editsWithoutFences(text, { code, isApartAbove, isApartBelow }) {
    const { holders, start, end } = code;
    const lines = codeLines(text, code);
    const lineBreak = lineBreakOf(text);
    const separator = prefixOf(holders).trimEnd();
    const below = isApartBelow ? lineBreak + separator : "";
    const codeEnd = endOfWords(text, end);
    const openLine = startOfLine(text, start);
    const outer = lineStartIn(text, openLine, holders);
    const indent = columnAt(text, start, outer) - outer.column + outer.spare;
    const isOnItemLine = holders.some(({ item }) => item?.lineStart === openLine);
    if (lines === null && isOnItemLine) {
      return [{ start: outer.position, end: codeEnd, text: below, isBehind: true }];
    }
    if (lines === null) {
      const outdented2 = editsWithoutIndent(text, openLine, holders, indent);
      return [...outdented2, { start, end: codeEnd, text: below, isBehind: true }];
    }
    const first = outdentedStart(text, lines.start, holders, indent);
    const narrowed = narrowedByBlankLine(text, holders, openLine, first.end);
    if (narrowed !== null) {
      const markerEnd = endOfWordsAbove(text, outer.position);
      const moved = [{ start: markerEnd, end: first.end, text: " " }];
      for (let line = endOfLine(text, lines.start) + 1; line <= lines.end; line = endOfLine(text, line) + 1) {
        const { end: wordsStart, spaces, isWhole } = outdentedStart(text, line, holders, indent);
        if (isWhole) {
          moved.push({ start: line, end: wordsStart, text: prefixOf(narrowed) + spaces });
        }
      }
      return [...moved, { start: lines.end, end: codeEnd, text: below, isBehind: true }];
    }
    const opening = isOnItemLine ? { start: outer.position, end: first.end, text: first.spaces } : { start: openLine, end: lines.start, text: isApartAbove ? separator + lineBreak : "" };
    const outdented = [];
    if (indent > 0) {
      const from = isOnItemLine ? endOfLine(text, lines.start) + 1 : lines.start;
      for (let line = from; line <= lines.end; line = endOfLine(text, line) + 1) {
        outdented.push(...editsWithoutIndent(text, line, holders, indent));
      }
    }
    const closing = { start: lines.end, end: codeEnd, text: below, isBehind: true };
    if (isEmptyInItem(text, code, lines)) {
      const line = isOnItemLine ? "" : prefixOf(holders);
      const above = isApartAbove && !isOnItemLine ? separator + lineBreak : "";
      const from = isOnItemLine ? outer.position : openLine;
      return [{ start: from, end: lines.end, text: above + line }, closing];
    }
    return [opening, ...outdented, closing];
  }
  function narrowedByBlankLine(text, holders, openLine, firstWords) {
    const last = holders.at(-1);
    const isBlank = blank.test(text.slice(firstWords, endOfLine(text, firstWords)));
    if (last === void 0 || last.item?.lineStart !== openLine || last.item.gap <= 1 || !isBlank) {
      return null;
    }
    const { item } = last;
    return [
      ...holders.slice(0, -1),
      { ...last, item: { ...item, width: item.width - item.gap + 1 } }
    ];
  }
  function editsWithoutIndent(text, lineStart, holders, indent) {
    const { start, end, spaces, isWhole } = outdentedStart(text, lineStart, holders, indent);
    if (indent === 0 || !isWhole) {
      return [];
    }
    if (text.slice(lineStart, end).includes("	")) {
      return [{ start: lineStart, end, text: prefixOf(holders) + spaces }];
    }
    return end > start ? [{ start, end, text: spaces }] : [];
  }
  function outdentedStart(text, lineStart, holders, indent) {
    const { position, spare, column, depth } = lineStartIn(text, lineStart, holders);
    const isWhole = depth === holders.length;
    const removed = isWhole ? indent : 0;
    let end = position;
    let width = spare;
    while (width < removed && end < text.length && " 	".includes(text.charAt(end))) {
      end += 1;
      width = columnAt(text, end, { position, column }) - column + spare;
    }
    const spaces = " ".repeat(Math.max(0, width - removed));
    return { start: position, end, spaces, isWhole };
  }
  function selectionOfCode({ text, start, end }, codes, result, move) {
    const lines = codes.map(
      (code) => codeLines(text, code) ?? { start: code.start, end: code.start }
    );
    const first = lines[0]?.start ?? start;
    const last = lines.at(-1)?.end ?? end;
    const lastSelected = lastPosition({ text, start, end });
    const isOnAll = start <= endOfLine(text, first) && startOfLine(text, last) <= lastSelected;
    const from = isOnAll ? Math.min(Math.max(start, first), last) : first;
    const to = isOnAll ? Math.min(Math.max(end, first), last) : last;
    const moved = { start: move(from), end: move(to) };
    const losesLine = lastPosition({ text: result, ...moved }) < moved.end;
    return losesLine ? { start: move(first), end: move(last) } : moved;
  }

  // src/divider.ts
  var blank2 = /^[ \t\r]*$/;
  var containers = /* @__PURE__ */ new Set(["Document", "BulletList", "OrderedList", "ListItem", "Blockquote"]);
  var markers2 = /* @__PURE__ */ new Set(["ListMark", "QuoteMark"]);
  var mostCharacters2 = 1e7;
  function toggleDivider(selection) {
    const { text } = selection;
    const before = blocksOf2(text);
    const pressed = dividersAt(selection, before.dividers);
    const whenRight = (result) => JSON.stringify(blocksOf2(result.text).others) === JSON.stringify(before.others) ? result : null;
    if (pressed.length === 0) {
      return whenRight(withDivider(selection, before)) ?? selection;
    }
    const removed = pressedWherePossible(
      { textLength: text.length, mostCharacters: mostCharacters2 },
      pressed,
      (some) => whenRight(withoutDividers(selection, some)),
      () => []
    );
    return removed?.selection ?? selection;
  }
  function blocksOf2(text) {
    const outermost2 = [];
    const dividers = [];
    const others = [];
    let holders = "";
    contentTree(text).tree.iterate({
      enter: ({ name: name2, from, to, node }) => {
        if (isOutermost(node)) {
          outermost2.push({ start: from, end: endOfWordsAbove(text, to) });
        }
        if (name2 === "HorizontalRule") {
          dividers.push({ start: from, end: to, isHeld: !isOutermost(node) });
        } else if (!containers.has(name2) && !markers2.has(name2)) {
          others.push(`${holders} ${name2} ${text.slice(from, to).trim()}`);
        }
        if (!containers.has(name2)) {
          return false;
        }
        holders += ` ${name2}`;
        return true;
      },
      leave: ({ name: name2 }) => {
        if (containers.has(name2)) {
          holders = holders.slice(0, -name2.length - 1);
        }
      }
    });
    return { outermost: outermost2, dividers, others };
  }
  function isOutermost(node) {
    return node.parent?.name === "Document";
  }
  function dividersAt(selection, dividers) {
    const { text, start } = selection;
    const lines = { start: startOfLine(text, start), end: endOfLine(text, lastPosition(selection)) };
    const onLines = dividers.filter((one) => one.start <= lines.end && lines.start <= one.end);
    if (onLines.length > 0 || !blank2.test(text.slice(lines.start, lines.end))) {
      return onLines;
    }
    return dividers.filter((one) => !one.isHeld && endOfLine(text, one.start) === lines.start - 1);
  }
  function withDivider(selection, { outermost: outermost2 }) {
    const { text } = selection;
    const lineBreak = lineBreakOf(text);
    const last = lastPosition(selection);
    const line = { start: startOfLine(text, last), end: endOfWords(text, last) };
    const block = outermost2.find(({ start, end }) => start <= line.end && line.start <= end);
    const replaced = block === void 0 ? line : { start: endOfWords(text, block.end), end: endOfWords(text, block.end) };
    const above = block === void 0 && (line.start === 0 || isBlankAbove(text, line.start)) ? "" : lineBreak;
    const added = `${above}${block === void 0 ? "" : lineBreak}---`;
    const below = isBlankBelow(text, replaced.end) ? "" : lineBreak;
    const written2 = text.slice(0, replaced.start) + added + below + text.slice(replaced.end);
    const caret = written2.indexOf("\n", replaced.start + added.length) + 1;
    return { text: written2, start: caret, end: caret };
  }
  function withoutDividers(selection, pressed) {
    const { text } = selection;
    const removed = pressed.map((divider2) => removedWith(text, divider2));
    let written2 = "";
    let position = 0;
    for (const { start: start2, end: end2 } of removed) {
      written2 += text.slice(position, start2);
      position = end2;
    }
    written2 += text.slice(position);
    const moved = (from) => removed.reduce((to, { start: start2, end: end2 }) => to - Math.max(0, Math.min(from, end2) - start2), from);
    const start = moved(selection.start);
    const end = moved(selection.end);
    const hasWords = /[^ \t\r\n]/.test(written2.slice(start, end));
    return hasWords || pressed.some(({ isHeld: isHeld2 }) => isHeld2) ? { text: written2, start, end } : apartFromDivider(written2, onBlankLine(written2, start));
  }
  function apartFromDivider(text, caret) {
    const selection = { text, start: caret, end: caret };
    if (dividersAt(selection, blocksOf2(text).dividers).length === 0) {
      return selection;
    }
    const lineBreak = lineBreakOf(text);
    const start = caret + lineBreak.length;
    return { text: text.slice(0, caret) + lineBreak + text.slice(caret), start, end: start };
  }
  function removedWith(text, { start, end, isHeld: isHeld2 }) {
    const lineStart = startOfLine(text, start);
    const lineEnd2 = endOfLine(text, end);
    if (isHeld2) {
      return { start, end: endOfWords(text, end) };
    }
    const isBetweenWords = !isBlankAbove(text, lineStart) && !isBlankBelow(text, lineEnd2);
    if (isBetweenWords) {
      return { start: lineStart, end: endOfWords(text, end) };
    }
    const isBlankTwice = isBlankAbove(text, lineStart) && isBlankBelow(text, lineEnd2);
    return { start: lineStart, end: (isBlankTwice ? endOfLine(text, lineEnd2 + 1) : lineEnd2) + 1 };
  }
  function onBlankLine(text, caret) {
    const isOnWords = !blank2.test(text.slice(caret, endOfLine(text, caret)));
    return isOnWords ? startOfLine(text, caret - 1) : caret;
  }
  function isBlankAbove(text, lineStart) {
    return lineStart > 0 && blank2.test(text.slice(startOfLine(text, lineStart - 1), lineStart - 1));
  }
  function isBlankBelow(text, position) {
    const lineEnd2 = endOfLine(text, position);
    return lineEnd2 < text.length && blank2.test(text.slice(lineEnd2 + 1, endOfLine(text, lineEnd2 + 1)));
  }

  // src/content.ts
  var markersOf = {
    "*": ["*", "**"],
    "~": ["~~"]
  };
  var punctuationOrSymbol = /[\p{P}\p{S}]/u;
  var symbol = /\p{S}/u;
  var space2 = /\s/;
  function contentOf(source, character, typed = null) {
    const { phrases: found, atoms, wrappers, others } = marksOf(source, character);
    const phrases2 = typed === null ? found : pairedAround(found, typed.caret);
    const marks = phrases2.flatMap(({ open, close }) => [open, close]).sort(byStart);
    const units = [];
    let text = "";
    let position = 0;
    let nextMark = 0;
    let nextAtom = 0;
    let isTyped = false;
    const addTyped = () => {
      if (typed !== null && !isTyped && position >= typed.caret) {
        for (const one of typed.characters) {
          units.push({ source: typed.caret, at: text.length, length: 0, ...kindOf(one) });
          text += one;
        }
        isTyped = true;
      }
    };
    while (position < source.length) {
      addTyped();
      const mark = marks[nextMark];
      const atom = atoms[nextAtom];
      if (mark?.start === position) {
        position = mark.end;
        nextMark += 1;
      } else if (atom?.start === position) {
        const { kind } = atom;
        const length = atom.end - atom.start;
        units.push({ source: position, at: text.length, length, edge: "punctuation", kind });
        text += source.slice(atom.start, atom.end);
        position = atom.end;
        nextAtom += 1;
      } else {
        const one = String.fromCodePoint(source.codePointAt(position) ?? 0);
        const { length } = one;
        units.push({ source: position, at: text.length, length, ...kindOf(one) });
        text += one;
        position += length;
      }
    }
    addTyped();
    const spanOf2 = ({ start, end }) => {
      const last = firstUnitFrom(units, end);
      const more = typed !== null && end === typed.caret ? typed.characters.length : 0;
      return { start: firstUnitFrom(units, start), end: last + more };
    };
    const spansOf = (marker) => phrases2.filter((phrase) => phrase.marker === marker).map(({ open, close }) => spanOf2({ start: open.end, end: close.start }));
    return {
      character,
      text,
      units,
      spans: { "*": spansOf("*"), "**": spansOf("**"), "~~": spansOf("~~") },
      wrappers: wrappers.map(spanOf2),
      structure: others.map(({ name: name2, ...range }) => ({ name: name2, ...spanOf2(range) })).filter(({ start, end }) => start < end)
    };
  }
  function pairedAround(phrases2, caret) {
    const bold = phrases2.find(({ close }) => close.start < caret && caret < close.end);
    const italic = phrases2.find(
      ({ open, close }) => open.end === bold?.open.start && close.start === bold.close.end
    );
    if (bold === void 0 || italic === void 0) {
      return phrases2;
    }
    const openEnd = bold.open.end;
    const closeStart = bold.close.start;
    return [
      ...phrases2.filter((phrase) => phrase !== bold && phrase !== italic),
      {
        marker: "**",
        open: { start: italic.open.start, end: openEnd - 1 },
        close: { start: caret, end: italic.close.end }
      },
      {
        marker: "*",
        open: { start: openEnd - 1, end: openEnd },
        close: { start: closeStart, end: caret }
      }
    ];
  }
  function byStart(one, other) {
    return one.start - other.start;
  }
  function kindOf(character) {
    if (space2.test(character)) {
      return { edge: "space", kind: character === "\n" ? "newline" : "filler" };
    }
    if (!punctuationOrSymbol.test(character)) {
      return { edge: "letter", kind: "word" };
    }
    return { edge: "punctuation", kind: symbol.test(character) ? "symbol" : "filler" };
  }
  function firstUnitFrom(units, position) {
    let low = 0;
    let high = units.length;
    while (low < high) {
      const middle = low + high >> 1;
      if ((units[middle]?.source ?? 0) < position) {
        low = middle + 1;
      } else {
        high = middle;
      }
    }
    return low;
  }
  function written({ character, text, units, spans }, selected) {
    const marks = /* @__PURE__ */ new Map();
    for (const marker of markersOf[character]) {
      for (const { start: start2, end: end2 } of spans[marker]) {
        marks.set(start2, (marks.get(start2) ?? 0) + marker.length);
        marks.set(end2, (marks.get(end2) ?? 0) + marker.length);
      }
    }
    let result = "";
    let copied = 0;
    let start = 0;
    let end = 0;
    const boundaries = /* @__PURE__ */ new Set([...marks.keys(), selected.start, selected.end]);
    for (const boundary of [...boundaries].sort((one, other) => one - other)) {
      const at = units[boundary]?.at ?? text.length;
      result += text.slice(copied, at);
      copied = at;
      if (boundary === selected.end) {
        end = result.length;
      }
      result += character.repeat(marks.get(boundary) ?? 0);
      if (boundary === selected.start) {
        start = result.length;
      }
    }
    return { text: result + text.slice(copied), start, end };
  }

  // src/phrases.ts
  function coverage(units, spans) {
    const held = new Uint8Array(units.length);
    for (const { start, end } of spans) {
      held.fill(1, start, end);
    }
    return held;
  }
  function isSolid(unit) {
    return unit?.kind === "word" || unit?.kind === "symbol" || unit?.kind === "picture";
  }
  function isEnd(unit) {
    return isSolid(unit) || unit?.kind === "wrapper";
  }
  function joined(units, spans, added, reach = "all") {
    const isBeside = (from, to) => hasOnlyGaps(units, from, to) && (reach !== "adjacent" || from >= to) && (reach !== "touching" || units.slice(from, to).every(({ edge }) => edge !== "space"));
    const beside = spans.filter(
      (span) => isBeside(span.end, added.start) && isBeside(added.end, span.start)
    );
    if (beside.length === 0) {
      return [...spans, added];
    }
    const whole = {
      start: Math.min(added.start, ...beside.map((span) => span.start)),
      end: Math.max(added.end, ...beside.map((span) => span.end))
    };
    const others = spans.filter((span) => !beside.includes(span));
    return reach === "next" ? [...others, whole] : joined(units, others, whole, reach);
  }
  function joinedWithAll(units, spans, added, reach = "all") {
    const ordered = [
      ...spans.map((span) => ({ span, isAdded: false })),
      ...added.map((span) => ({ span, isAdded: true }))
    ].sort((one, other) => one.span.start - other.span.start);
    const rows = [];
    for (const { span, isAdded } of ordered) {
      const row = rows.at(-1);
      const isBeside = row !== void 0 && (reach === "all" ? hasOnlyGaps(units, row.end, span.start) : row.end >= span.start);
      if (isBeside) {
        row.end = Math.max(row.end, span.end);
        row.hasAdded ||= isAdded;
        row.spans.push(span);
      } else {
        rows.push({ ...span, hasAdded: isAdded, spans: [span] });
      }
    }
    return rows.flatMap(
      ({ start, end, hasAdded, spans: apart }) => hasAdded ? [{ start, end }] : apart
    );
  }
  function hasOnlyGaps(units, from, to) {
    for (let index = from; index < to; index += 1) {
      const unit = units[index];
      if (isSolid(unit) || unit?.kind === "newline") {
        return false;
      }
    }
    return true;
  }
  function isLoose(unit) {
    return unit?.edge === "punctuation" && (unit.kind === "symbol" || unit.kind === "filler");
  }
  function withoutWords(units, spans, removed) {
    let { start, end } = removed;
    while (isLoose(units[start - 1])) {
      start -= 1;
    }
    while (isLoose(units[end])) {
      end += 1;
    }
    const holds3 = (span) => span.start < removed.end && removed.start < span.end;
    return spans.flatMap(
      (span) => holds3(span) ? without2(units, [span], { start, end }, isEnd) : [span]
    );
  }
  function without2(units, spans, removed, canEnd) {
    return spans.flatMap((span) => {
      if (span.end <= removed.start || span.start >= removed.end) {
        return [span];
      }
      let end = removed.start;
      while (end > span.start && !canEnd(units[end - 1])) {
        end -= 1;
      }
      let start = removed.end;
      while (start < span.end && !canEnd(units[start])) {
        start += 1;
      }
      return [
        { start: span.start, end },
        { start, end: span.end }
      ].filter((part) => part.start < part.end);
    });
  }
  function plansWith(content2, marker, changed2) {
    const others = content2.spans[otherMarker(marker)];
    const whole = placed(content2, changed2);
    return [
      withSpans(content2, marker, placed(content2, cutWhereCrossing(whole, others)), others),
      withSpans(content2, marker, whole, placed(content2, cutWhereCrossing(others, whole)))
    ];
  }
  function withSpans(content2, marker, spans, others) {
    return {
      ...content2,
      spans: { ...content2.spans, [otherMarker(marker)]: others, [marker]: spans }
    };
  }
  function otherMarker(marker) {
    return marker === "*" ? "**" : "*";
  }
  function placed({ units, wrappers }, spans) {
    const wrappersBeside = finderOfThoseBeside(wrappers);
    const fitted = (whole) => whole.flatMap((span) => fittedToWrappers(units, span, wrappersBeside(span)));
    return fitted(tidied(units, fitted(spans)));
  }
  function fittedToWrappers(units, span, wrappers) {
    const crossed = wrappers.find((words) => {
      const isApart = span.end < words.start || span.start > words.end;
      const isAround2 = span.start < words.start && span.end > words.end;
      const isInside = span.start >= words.start && span.end <= words.end;
      return !isApart && !isAround2 && !isInside;
    });
    if (crossed === void 0) {
      return [span];
    }
    return [
      { start: span.start, end: Math.min(span.end, crossed.start - 1) },
      { start: Math.max(span.start, crossed.start), end: Math.min(span.end, crossed.end) },
      { start: Math.max(span.start, crossed.end + 1), end: span.end }
    ].filter(({ start, end }) => start < end && units.slice(start, end).some(isSolid)).flatMap((part) => fittedToWrappers(units, part, wrappers));
  }
  function cutWhereCrossing(spans, others) {
    return spans.flatMap((span) => {
      const cuts = others.flatMap((other) => {
        if (span.start < other.start && other.start < span.end && span.end < other.end) {
          return [other.start];
        }
        return other.start < span.start && span.start < other.end && other.end < span.end ? [other.end] : [];
      });
      const edges = [span.start, ...cuts.sort((one, another) => one - another), span.end];
      return edges.slice(1).map((end, index) => ({ start: edges[index] ?? end, end }));
    });
  }
  function tidied(units, spans) {
    return spans.map((span) => {
      let { start, end } = span;
      while (start < end && !canMark(units[start], units[start - 1])) {
        start += 1;
      }
      while (start < end && !canMark(units[end - 1], units[end])) {
        end -= 1;
      }
      return { start, end };
    }).filter(({ start, end }) => start < end);
  }
  function canMark(inside, outside2) {
    return inside?.edge === "letter" || inside?.edge === "punctuation" && outside2?.edge !== "letter";
  }

  // src/paragraph.ts
  var blankLine = /^[\s>]*$/;
  function paragraphAround(text, position) {
    let start = startOfLine(text, position);
    let end = endOfLine(text, position);
    if (blankLine.test(text.slice(start, end))) {
      return null;
    }
    while (start > 0) {
      const before = startOfLine(text, start - 1);
      if (blankLine.test(text.slice(before, start - 1))) {
        break;
      }
      start = before;
    }
    while (end < text.length) {
      const after = endOfLine(text, end + 1);
      if (blankLine.test(text.slice(end + 1, after))) {
        break;
      }
      end = after;
    }
    return { start, end };
  }
  function readsAlone(text, part) {
    const alone = text.slice(part.start, part.end);
    return JSON.stringify(marksWithin(marksOf(text), part)) === JSON.stringify(marksWithin(marksOf(alone), { start: 0, end: alone.length }));
  }
  function readingAround(text, part) {
    const moved = (position) => {
      if (position <= part.start) {
        return position;
      }
      return position < part.end ? "inside" : `end + ${position - part.end}`;
    };
    const { others, untouchable } = marksOf(text);
    return JSON.stringify(
      [...others, ...untouchable].filter(({ start, end }) => start < part.start || end > part.end).map((range) => ({ ...range, start: moved(range.start), end: moved(range.end) }))
    );
  }
  function marksWithin(marks, part) {
    const isInside = ({ start, end }) => start < part.end && part.start < end;
    const moved = (range) => ({
      ...range,
      start: Math.max(range.start, part.start) - part.start,
      end: Math.min(range.end, part.end) - part.start
    });
    const within = (ranges) => ranges.filter(isInside).map(moved);
    return {
      phrases: marks.phrases.filter(({ open, close }) => isInside({ start: open.start, end: close.end })).map(({ marker, open, close }) => ({ marker, open: moved(open), close: moved(close) })),
      untouchable: within(marks.untouchable),
      addresses: within(marks.addresses),
      atoms: within(marks.atoms),
      wrappers: within(marks.wrappers),
      others: within(marks.others.filter(({ start, end }) => start > part.start || end < part.end))
    };
  }

  // src/emphasis.ts
  function wrap(selection, marker) {
    return selection.text.slice(selection.start, selection.end).trim() === "" ? wrapCaret(selection, marker) : wrapWords(selection, marker);
  }
  var mostCharacters3 = 1e7;
  function wrapWords(selection, marker) {
    const content2 = contentOf(selection.text, characterOf(marker));
    const before = coverage(content2.units, content2.spans[marker]);
    const lines = selectedLines(selection, content2, before);
    const isMarked = (some) => isWhollyCovered(content2.units, some, before);
    const pressed = (removes) => pressedWherePossible(
      { textLength: selection.text.length, mostCharacters: mostCharacters3 },
      lines,
      (some) => pressedLines(content2, some, marker, removes),
      (some) => failingLines(content2, some, marker, removes)
    );
    const added = isMarked(lines) ? null : pressed(false);
    if (added === null && !isMarked(lines)) {
      return selection;
    }
    const result = added === null || isMarked(added.lines) ? pressed(true) : added;
    return result?.selection ?? selection;
  }
  function linePlans(content2, lines, marker, removes) {
    const { units, spans } = content2;
    const intended = coverage(units, spans[marker]);
    for (const line of lines) {
      intended.fill(removes ? 0 : 1, line.start, line.end);
    }
    if (removes) {
      const left = lines.reduce(
        (current, line) => withoutWords(units, current, line),
        spans[marker]
      );
      return { plans: plansWith(content2, marker, left), intended };
    }
    const whole = joinedWithAll(units, spans[marker], lines);
    const apart = joinedWithAll(units, spans[marker], lines, "adjacent");
    const changes = whole.length === apart.length ? [whole] : [whole, apart];
    return { plans: changes.flatMap((changed2) => plansWith(content2, marker, changed2)), intended };
  }
  function pressedLines(content2, lines, marker, removes) {
    const { units, spans } = content2;
    const { plans, intended } = linePlans(content2, lines, marker, removes);
    for (const plan of plans) {
      const after = coverage(units, plan.spans[marker]);
      const selected = removes ? wholeOf(lines) : covered(lines, after);
      const other = otherMarker(marker);
      const keepsOther = hasStyles(
        units,
        coverage(units, plan.spans[other]),
        coverage(units, spans[other])
      );
      if (selected !== null && hasStyles(units, after, intended) && keepsOther) {
        const result = written(plan, selected);
        const read2 = contentOf(result.text, content2.character);
        const structure = removes ? withoutNewBoxes(read2.structure, content2.structure) : read2.structure;
        if (hasPhrasesOf(read2, plan) && isSame(structure, content2.structure)) {
          return result;
        }
      }
    }
    return null;
  }
  function failingLines(content2, lines, marker, removes) {
    const { units } = content2;
    const { plans, intended } = linePlans(content2, lines, marker, removes);
    const [plan = content2] = plans;
    const after = coverage(units, plan.spans[marker]);
    const planned = readingOfLines(plan);
    const { text } = written(plan, wholeOf(lines));
    const reread = contentOf(text, content2.character);
    const structure = removes ? withoutNewBoxes(reread.structure, content2.structure) : reread.structure;
    const read2 = readingOfLines({ ...reread, structure });
    let lineNumber = 0;
    let position = 0;
    return lines.filter(({ start, end }) => {
      for (; position < start; position += 1) {
        lineNumber += units[position]?.kind === "newline" ? 1 : 0;
      }
      const selected = units.slice(start, end);
      const isStyled = hasStyles(selected, after.slice(start, end), intended.slice(start, end));
      return !isStyled || planned[lineNumber] !== read2[lineNumber];
    });
  }
  function readingOfLines({ character, text, units, spans, structure }) {
    const styles = markersOf[character].map((marker) => coverage(units, spans[marker]));
    const names = /* @__PURE__ */ new Map();
    for (const { name: name2, start } of structure) {
      names.set(start, `${names.get(start) ?? ""}<${name2}>`);
    }
    return units.map(
      ({ at, length, kind }, index) => kind === "newline" ? "\n" : `${names.get(index) ?? ""}${text.slice(at, at + length)}${styles.map((held) => held[index]).join("")}`
    ).join("").split("\n");
  }
  function wrapCaret(selection, marker) {
    const { text, start: caret } = selection;
    const paragraph = selection.end === caret ? paragraphAround(text, caret) : null;
    if (paragraph === null || !readsAlone(text, paragraph)) {
      return wrapCaretIn(selection, marker);
    }
    const { start, end } = paragraph;
    const position = caret - start;
    const alone = { text: text.slice(start, end), start: position, end: position };
    const pressed = wrapCaretIn(alone, marker);
    const result = {
      text: text.slice(0, start) + pressed.text + text.slice(end),
      start: start + pressed.start,
      end: start + pressed.end
    };
    const changed2 = { start, end: start + pressed.text.length };
    const isRight = readsAlone(result.text, changed2) && readingAround(result.text, changed2) === readingAround(text, paragraph);
    return isRight ? result : wrapCaretIn(selection, marker);
  }
  function wrapCaretIn(selection, marker) {
    const character = characterOf(marker);
    const text = withMarksAfterSpaces(selection.text, selection.end, character);
    const { atoms, untouchable, addresses, others } = marksOf(text, character);
    const atom = atoms.find(({ start, end }) => start < selection.end && selection.end < end);
    const box2 = others.find(
      ({ name: name2, start, end }) => name2 === "TaskMarker" && start <= selection.end && selection.end <= end
    );
    if (box2 !== void 0 && !/[ \t]/.test(text.charAt(box2.end))) {
      return selection;
    }
    const caret = atom?.end ?? (box2 === void 0 ? selection.end : box2.end + 1);
    const isUntouchable = [...untouchable, ...addresses].some(
      (block) => block.start <= caret && caret <= block.end && !isEmptyPair(text, block, caret)
    );
    if (isUntouchable) {
      return selection;
    }
    const ended = selection.start === selection.end ? pastTypedSpaces(text, caret, marker) : null;
    const pressed = ended ?? rejoinedCaret(text, caret, marker) ?? pressedCaret(text, caret, marker);
    return pressed === null || startsCodeBlock(pressed) ? selection : pressed;
  }
  function withMarksAfterSpaces(text, caret, character) {
    if (text[caret] !== character) {
      return text;
    }
    const lineStart = startOfLine(text, caret);
    let end = caret;
    while (end > lineStart && !(text[end - 1] === character && text[end] === " ")) {
      end -= 1;
    }
    const closed = marksOf(text.slice(0, end), character).phrases.map(({ close }) => close.end);
    let start = end;
    while (start > lineStart && text[start - 1] === character && !closed.includes(start)) {
      start -= 1;
    }
    let words = end;
    while (words < caret && text[words] === " ") {
      words += 1;
    }
    const isAfterWord = start > lineStart && !/[\s\\]/.test(text[start - 1] ?? "");
    const { atoms } = marksOf(text, character);
    const isInAtom = atoms.some((atom) => atom.start < end && start < atom.end);
    if (start === end || !isAfterWord || isInAtom) {
      return text;
    }
    const moved = text.slice(0, start) + text.slice(end, words) + text.slice(start, end) + text.slice(words);
    const looseIn = (one) => looseMarksIn(contentOf(withTyped(one, { characters: "x", caret }), character));
    return looseIn(moved) < looseIn(text) ? moved : text;
  }
  function rejoinedCaret(text, caret, marker) {
    const character = characterOf(marker);
    if (text[caret - 1] !== character) {
      return null;
    }
    const typed = { characters: "x", caret };
    const readings = [
      contentOf(text, character, typed),
      contentOf(withTyped(text, typed), character)
    ];
    for (const content2 of readings) {
      for (const whole of joinedAtCaret(content2, caret, marker)) {
        const index = firstUnitFrom(content2.units, caret);
        const { text: changed2, start } = written(whole, { start: index, end: index + 1 });
        const before = changed2.slice(0, start) + changed2.slice(start + 1);
        const isMoved = before !== text || start !== caret;
        const again = isMoved ? pressedCaret(before, start, marker) : null;
        if (again?.text === text && again.start === caret) {
          return { text: before, start, end: start };
        }
      }
    }
    return withoutEmptyMarks(text, caret, marker);
  }
  function withoutEmptyMarks(text, caret, marker) {
    const start = caret - marker.length;
    const end = caret + marker.length;
    if (text.slice(Math.max(0, start), end) !== marker + marker) {
      return null;
    }
    const before = text.slice(0, start) + text.slice(end);
    const character = characterOf(marker);
    if (looseMarksIn(contentOf(before, character)) >= looseMarksIn(contentOf(text, character))) {
      return null;
    }
    const again = pressedCaret(before, start, marker);
    return again?.text === text && again.start === caret ? { text: before, start, end: start } : null;
  }
  function joinedAtCaret(content2, caret, marker) {
    const { units, spans } = content2;
    const index = firstUnitFrom(units, caret);
    const other = otherMarker(marker);
    const wholes = joinedAround(units, spans[marker], index);
    const others = joinedAround(units, spans[other], index);
    return [...others, spans[other]].flatMap(
      (ofOther) => wholes.map((whole) => withSpans(content2, marker, whole, ofOther))
    );
  }
  function joinedAround(units, spans, index) {
    if (isHeld(spans, index)) {
      return [];
    }
    const ways = /* @__PURE__ */ new Map();
    for (const reach of ["all", "next", "touching"]) {
      const way = joined(units, spans, { start: index, end: index + 1 }, reach);
      const whole = way.find(({ start, end }) => start < index && index < end);
      if (whole !== void 0) {
        ways.set(`${whole.start}-${whole.end}`, way);
      }
    }
    return [...ways.values()];
  }
  function pastTypedSpaces(text, caret, marker) {
    const character = characterOf(marker);
    const lineStart = startOfLine(text, caret);
    const words = text.slice(0, lineStart) + text.slice(lineStart, caret).trimEnd();
    if (words.length === caret || text[caret] !== character) {
      return null;
    }
    const trimmed2 = words + text.slice(caret);
    const read2 = contentOf(trimmed2, character, { characters: "x", caret: words.length });
    if (!isHeld(read2.spans[marker], firstUnitFrom(read2.units, words.length))) {
      return null;
    }
    if (isBeforePhrase(text, caret, character) && looseMarksIn(contentOf(text, character)) <= looseMarksIn(read2)) {
      return null;
    }
    const ended = pressedCaret(trimmed2, words.length, marker);
    if (ended === null) {
      return null;
    }
    const spaces = text.slice(words.length, caret);
    const end = ended.start + spaces.length;
    const changed2 = ended.text.slice(0, ended.start) + spaces + ended.text.slice(ended.start);
    return { text: changed2, start: end, end };
  }
  function pressedCaret(text, caret, marker) {
    const best = bestCaretPress(text, caret, marker);
    return best === null ? null : { text: best.text, start: best.start, end: best.end };
  }
  function bestCaretPress(text, caret, marker) {
    const character = characterOf(marker);
    const letter = { characters: "x", caret };
    const space3 = { characters: " ", caret };
    const result = pressedLetter(text, letter, space3, marker);
    if (!isAtWordEdge(text, caret, character) || completesOthers(text, letter, character)) {
      return result;
    }
    const beforeSpace = contentOf(text, character, space3);
    if (!isHeld(beforeSpace.spans[marker], firstUnitFrom(beforeSpace.units, caret))) {
      return result;
    }
    const ended = pressedTyped(text, space3, beforeSpace, marker);
    const word = { characters: " x", caret };
    const beforeWord = contentOf(text, character, word);
    const isInBoth = isHeld(
      beforeWord.spans[otherMarker(marker)],
      firstUnitFrom(beforeWord.units, caret)
    );
    const continued = isInBoth ? pressedTyped(text, word, beforeWord, marker) : null;
    const found = [result, ended, continued].filter((press2) => press2 !== null);
    const keeping = found.filter(({ keepsOther }) => keepsOther);
    return fullest(keeping.length > 0 ? keeping : found, character);
  }
  function fullest(presses, character) {
    const [first = null, ...others] = presses;
    return others.reduce((best, press2) => {
      const more = charactersHeld(press2, character) - charactersHeld(best ?? press2, character);
      const isShorter = press2.text.length < (best ?? press2).text.length;
      return more > 0 || more === 0 && isShorter ? press2 : best;
    }, first);
  }
  function isAtWordEdge(text, caret, character) {
    let before = caret - 1;
    while (text[before] === character) {
      before -= 1;
    }
    let after = caret;
    while (text[after] === character) {
      after += 1;
    }
    return [text[before], text[after]].some((beside = " ") => /[\s_*~]/.test(beside));
  }
  function charactersHeld({ text }, character) {
    const { units, spans } = contentOf(text, character);
    const held = markersOf[character].flatMap((marker) => [...coverage(units, spans[marker])]);
    return held.filter(Boolean).length;
  }
  function pressedLetter(text, letter, space3, marker) {
    const character = characterOf(marker);
    const asWritten2 = contentOf(text, character, letter);
    const clearest = clearestReading(text, letter, space3, character);
    if (clearest === null) {
      return null;
    }
    const isSameAsWritten = String(stylesOfOthers(clearest[1], letter.caret)) === String(stylesOfOthers(asWritten2, letter.caret));
    const pressed = clearest[0] === space3 && isSameAsWritten ? pressedTyped(text, letter, asWritten2, marker) : null;
    return pressed ?? pressedTyped(text, ...clearest, marker);
  }
  function clearestReading(text, letter, space3, character) {
    const { caret } = letter;
    const asWritten2 = contentOf(text, character, letter);
    if (text[caret - 1] !== character && text[caret] !== character) {
      return completesOthers(text, letter, character) ? [letter, contentOf(withTyped(text, letter), character)] : [letter, asWritten2];
    }
    const styles = stylesOfOthers(asWritten2, caret);
    const isInsideMark = marksOf(text, character).phrases.flatMap(({ open, close }) => [open, close]).some(({ start, end }) => start < caret && caret < end);
    let clearest = null;
    let most = -1;
    for (const typed of [letter, space3]) {
      const reading = contentOf(withTyped(text, typed), character);
      const others = stylesOfOthers(reading, caret);
      if (!isInsideMark && isEvenlyMarked(text, caret, character) && isAlone(reading, caret)) {
        return [typed, reading];
      }
      const isLosing = styles.some((held, index) => held && !others[index]);
      const isGaining = others.some((held, index) => held && !styles[index]);
      if (typed === letter && isLosing && isGaining) {
        return isBeforePhrase(text, caret, character) ? [letter, asWritten2] : null;
      }
      const count = others.filter(Boolean).length;
      if (count > most && !isLosing) {
        const keepsWrappers = reading.wrappers.length >= asWritten2.wrappers.length;
        clearest = keepsWrappers ? [typed, reading] : [letter, asWritten2];
        most = count;
      }
    }
    return clearest;
  }
  function isAlone({ character, units, spans }, caret) {
    const typed = firstUnitFrom(units, caret);
    return markersOf[character].flatMap((marker) => spans[marker]).some(({ start, end }) => start === typed && end === typed + 1);
  }
  function isEvenlyMarked(text, caret, character) {
    let count = 0;
    while (text[caret - 1 - count] === character && text[caret + count] === character) {
      count += 1;
    }
    return text[caret - 1 - count] !== character && text[caret + count] !== character;
  }
  function isBeforePhrase(text, caret, character) {
    const { phrases: phrases2 } = marksOf(text, character);
    return text[caret - 1] !== character && phrases2.some(({ open }) => open.start === caret);
  }
  function looseMarksIn({ character, text }) {
    return text.split(character).length - 1;
  }
  function isEmptyPair(text, { start, end }, caret) {
    const block = text.slice(start, end);
    if (text[caret - 1] === "*" && text[caret] === "*") {
      return /^[*\s]+$/.test(block);
    }
    const [, ...later] = block.trimEnd().split("\n");
    const isClosed = /^[\s>]*~{4,}$/.test(later.at(-1) ?? "");
    return start === caret - 2 && /^~{4}(?!~)/.test(block) && !isClosed;
  }
  function startsCodeBlock({ text, start }) {
    return text.slice(Math.max(0, start - 2), start + 2) === "~~~~" && marksOf(text).untouchable.some(
      (block) => block.start < start && start < block.end && !isEmptyPair(text, block, start)
    );
  }
  function completesOthers(text, typed, character) {
    const { wrappers } = marksOf(text, character);
    const { wrappers: completed } = marksOf(withTyped(text, typed), character);
    const aroundCaret = (ranges) => ranges.filter(({ start, end }) => start <= typed.caret && typed.caret <= end).length;
    return completed.length > wrappers.length && aroundCaret(completed) > aroundCaret(wrappers);
  }
  function stylesOfOthers({ character, text, units, spans }, caret) {
    const typed = firstUnitFrom(units, caret);
    const others = units.flatMap(
      (unit, index) => isSolid(unit) && index !== typed && text[unit.at] !== character ? [index] : []
    );
    return markersOf[character].flatMap((marker) => {
      const held = coverage(units, spans[marker]);
      return others.map((index) => held[index] === 1);
    });
  }
  function withTyped(text, { characters, caret }) {
    return text.slice(0, caret) + characters + text.slice(caret);
  }
  function pressedTyped(text, typed, content2, marker) {
    const { character, units, spans } = content2;
    const index = firstUnitFrom(units, typed.caret);
    const { length } = typed.characters;
    const position = { start: index, end: index + length };
    const other = otherMarker(marker);
    const asTyped = withTyped(text, typed);
    const structures = (completesOthers(text, typed, character) ? [asTyped] : [asTyped, text]).map(
      (one) => contentOf(one, character).structure
    );
    const isElsewhere = units.map((_, unit) => unit < position.start || unit >= position.end);
    for (const plan of caretPlans(content2, position, marker)) {
      const { text: changed2, start } = written(plan, position);
      const keepsStyles = markersOf[character].every((kind) => {
        const intended = coverage(units, spans[kind]);
        const after = coverage(units, plan.spans[kind]);
        if (units.some((unit, at) => unit.kind === "wrapper" && after[at] !== intended[at])) {
          return false;
        }
        return hasStyles(
          units,
          after,
          intended.map((held, unit) => isElsewhere[unit] ? held : after[unit] ?? 0)
        );
      });
      const read2 = contentOf(changed2, character);
      const isRight = keepsStyles && changed2.startsWith(typed.characters, start) && hasPhrasesOf(read2, plan) && [read2.structure, withoutUnits(read2.structure, position)].some(
        (after) => structures.some((before) => isSame(before, after))
      );
      if (isRight) {
        return {
          text: changed2.slice(0, start) + changed2.slice(start + length),
          start,
          end: start,
          keepsOther: isHeld(plan.spans[other], index) === isHeld(spans[other], index)
        };
      }
    }
    return null;
  }
  function caretPlans(content2, position, marker) {
    const { units, spans } = content2;
    if (!isHeld(spans[marker], position.start)) {
      const whole = joined(units, spans[marker], position, "next");
      const isFirst = whole.some(({ start }) => start === position.start);
      const next = units[position.end];
      const isBeforeWord = next !== void 0 && next.edge !== "space" && whole.some(({ end }) => end === position.end);
      const isCut = whole.some(
        (span) => contains(span, position) && units.slice(span.start, span.end).some(({ kind }, at) => kind === "wrapper" && !isHeld(spans[marker], span.start + at))
      );
      const wholePlans = plansWith(content2, marker, whole);
      if (!isFirst && !isBeforeWord && !isCut) {
        return wholePlans;
      }
      return [
        ...plansWith(content2, marker, joined(units, spans[marker], position, "adjacent")),
        ...plansWith(content2, marker, joined(units, spans[marker], position, "touching")),
        ...isCut ? wholePlans : []
      ];
    }
    const isNoSpace = (unit) => unit?.edge !== "space";
    const changed2 = without2(units, spans[marker], position, isNoSpace);
    const others = without2(units, spans[otherMarker(marker)], position, isNoSpace);
    return [
      ...plansWith(content2, marker, changed2),
      ...plansWith(withSpans(content2, marker, spans[marker], others), marker, changed2)
    ];
  }
  function isHeld(spans, index) {
    return spans.some(({ start, end }) => start <= index && index < end);
  }
  function selectedLines({ text, start, end }, { character, units, structure }, held) {
    const bareMarkers = new Set(
      structure.filter(({ name: name2 }) => name2 === "ListMark").map((mark) => `${mark.start}-${mark.end}`)
    );
    const closingHashes = new Map(
      structure.filter(({ name: name2 }) => name2 === "HeaderMark").map((mark) => [mark.end, mark.start])
    );
    const { addresses } = marksOf(text);
    const isInAddress = (line) => addresses.some((address) => address.start < line.end && line.start < address.end);
    const isLooseMark = (index) => {
      const unit = units[index];
      return unit?.length === 1 && text[unit.source] === character && held[index] !== 1;
    };
    return wordLines(text).flatMap((line) => {
      const written2 = withoutSpaces(units, unitsOf(units, line));
      const wordsEnd = closingHashes.get(written2.end) ?? written2.end;
      const whole = withoutSpaces(units, { ...written2, end: wordsEnd });
      const isPicture = whole.end - whole.start === 1 && units[whole.start]?.kind === "picture";
      if (isPicture || isInAddress(line) || bareMarkers.has(`${whole.start}-${whole.end}`)) {
        return [];
      }
      const from = Math.max(start, line.start);
      const to = Math.min(end, line.end);
      const selected = unitsOf(units, { start: from, end: to });
      const inside = { ...selected, end: Math.min(selected.end, wordsEnd) };
      const nearer = character === "~" ? withoutMarksApart(isLooseMark, units, inside) : inside;
      const words = withoutSpaces(units, withoutOuter(isLooseMark, units, nearer));
      return from < to && words.start < words.end ? [words] : [];
    });
  }
  function unitsOf(units, { start, end }) {
    return { start: firstUnitEndingAfter(units, start), end: firstUnitFrom(units, end) };
  }
  function firstUnitEndingAfter(units, position) {
    const next = firstUnitFrom(units, position);
    const previous = units[next - 1];
    const isInside = units[next]?.source !== position && previous !== void 0 && position < previous.source + previous.length;
    return isInside ? next - 1 : next;
  }
  function withoutSpaces(units, range) {
    let { start, end } = range;
    while (start < end && units[start]?.edge === "space") {
      start += 1;
    }
    while (start < end && units[end - 1]?.edge === "space") {
      end -= 1;
    }
    return { start, end };
  }
  function withoutOuter(isLooseMark, units, { start, end }) {
    let first = start;
    while (first < end && units[first]?.kind === "filler") {
      first += 1;
    }
    if (first === end) {
      return { start, end };
    }
    let last = end;
    while (units[last - 1]?.kind === "filler") {
      last -= 1;
    }
    let words = { start: first, end: last };
    while (words.start > start && !isLooseMark(words.start - 1)) {
      words = { ...words, start: words.start - 1 };
    }
    while (words.end < end && !isLooseMark(words.end)) {
      words = { ...words, end: words.end + 1 };
    }
    return words;
  }
  function withoutMarksApart(isLooseMark, units, range) {
    let { start, end } = withoutSpaces(units, range);
    while (start < end && isLooseMark(start) && units[start + 1]?.edge === "space") {
      ({ start, end } = withoutSpaces(units, { start: start + 1, end }));
    }
    while (start < end && isLooseMark(end - 1) && units[end - 2]?.edge === "space") {
      ({ start, end } = withoutSpaces(units, { start, end: end - 1 }));
    }
    return start < end ? { start, end } : range;
  }
  function isWhollyCovered(units, lines, held) {
    const selected = lines.flatMap(
      ({ start, end }) => Array.from({ length: end - start }, (_, offset) => start + offset)
    );
    const solid = selected.filter((index) => isSolid(units[index]));
    return (solid.length > 0 ? solid : selected).every((index) => held[index] === 1);
  }
  function covered(lines, held) {
    let { start, end } = wholeOf(lines);
    while (start < end && held[start] !== 1) {
      start += 1;
    }
    while (start < end && held[end - 1] !== 1) {
      end -= 1;
    }
    return start < end ? { start, end } : null;
  }
  function wholeOf(lines) {
    return { start: lines[0]?.start ?? 0, end: lines.at(-1)?.end ?? 0 };
  }
  function hasStyles(units, held, intended) {
    return units.every(
      ({ kind }, index) => kind !== "word" && kind !== "picture" || held[index] === intended[index]
    );
  }
  function hasPhrasesOf(read2, plan) {
    return read2.text === plan.text && markersOf[plan.character].every((marker) => {
      const expected = coverage(plan.units, plan.spans[marker]);
      return coverage(read2.units, read2.spans[marker]).every(
        (held, index) => held === expected[index]
      );
    });
  }
  function isSame(one, other) {
    return JSON.stringify(one) === JSON.stringify(other);
  }
  function withoutUnits(structure, units) {
    const moved = (index) => index - Math.max(0, Math.min(index, units.end) - units.start);
    return structure.map(({ name: name2, start, end }) => ({ name: name2, start: moved(start), end: moved(end) })).filter(({ start, end }) => start < end);
  }

  // src/characters.ts
  function isInsideCharacter(text, position) {
    return (text.codePointAt(position - 1) ?? 0) > 65535;
  }
  function withWholeCharacters({ text, start, end }) {
    const isMovedBack = start < end && isInsideCharacter(text, start);
    const past = (position) => position + (isInsideCharacter(text, position) ? 1 : 0);
    return { text, start: isMovedBack ? start - 1 : past(start), end: past(end) };
  }

  // src/inlineCode.ts
  var mostCharacters4 = 1e6;
  var phraseMarks = /^(?:EmphasisMark|StrikethroughMark)$/;
  var atomNames = /* @__PURE__ */ new Set(["Autolink", "Entity", "Escape"]);
  var gapNames = /* @__PURE__ */ new Set(["Image", "HardBreak", "HeaderMark", "ListMark", "TaskMarker"]);
  var blockNames = /^(?:Paragraph|ATXHeading\d|SetextHeading\d)$/;
  var aroundWords = /^(?:Document|Paragraph|\w+Heading\d|\w+List|ListItem|ListMark|Blockquote|QuoteMark|HeaderMark)$/;
  var wordless = /^(?:FencedCode|CodeBlock|HorizontalRule)$/;
  var lineMark = /^(?:ListMark|QuoteMark|HeaderMark)$/;
  function toggleInlineCode(selection) {
    return selection.text.slice(selection.start, selection.end).trim() === "" ? toggleAtCaret(selection.text, selection.end) ?? selection : toggleWords(selection);
  }
  function toggleWords(selection) {
    const reading = readingOf(selection.text);
    const pieces = selectedPieces(reading, selection);
    if (pieces.length === 0) {
      return selection;
    }
    const isCoded = codedIn(reading);
    const added = pieces.every(isCoded) ? null : pressedWherePossible(
      { textLength: reading.text.length, mostCharacters: mostCharacters4 },
      pieces,
      (some) => selectionWhenRight(reading, writtenWith(reading, some)),
      (some) => failingIn(reading, writtenWith(reading, some), some)
    );
    if (added !== null && !added.lines.every(isCoded)) {
      return added.selection;
    }
    return withoutCode(reading, codesIn(reading, pieces.filter(isCoded))) ?? selection;
  }
  function withoutCode(reading, codes) {
    const pressed = pressedWherePossible(
      { textLength: reading.text.length, mostCharacters: mostCharacters4 },
      codes,
      (some) => selectionWhenRight(reading, unwrapped(reading, some)),
      (some) => failingIn(reading, unwrapped(reading, some), some)
    );
    return pressed?.selection ?? null;
  }
  function toggleAtCaret(text, position) {
    const reading = readingOf(text);
    const empty = emptyCodeAround(reading, position);
    if (empty !== null) {
      return caretAt(empty.start, text.slice(0, empty.start) + text.slice(empty.end));
    }
    const { untouchable, addresses } = marksOf(text);
    if ([...untouchable, ...addresses].some((block) => isAt(block, position))) {
      return null;
    }
    const caret = caretInWords(reading, position);
    const code = reading.codes.find((one) => isAt(one, caret));
    return code === void 0 ? withEmptyCode(reading, caret) : pressedInCode(reading, code, caret);
  }
  function pressedInCode(reading, code, caret) {
    const { text } = reading;
    const { start, end, words } = code;
    if (caret === start) {
      return caretAt(words.start, text);
    }
    if (caret === end) {
      return caretAt(words.end, text);
    }
    if (caret >= words.end) {
      return caretAt(end, text);
    }
    if (caret <= words.start) {
      return caretAt(start, text);
    }
    const result = withoutCode(reading, [code]);
    return result === null ? null : caretAt(start + caret - words.start, result.text);
  }
  function withEmptyCode({ text, nodes }, caret) {
    const typed = readingOf(`${text.slice(0, caret)}x${text.slice(caret)}`);
    const letter = { start: caret, end: caret + 1 };
    const isLetter = selectedPieces(typed, letter).some(
      ({ start: start2, end: end2 }) => start2 === letter.start && end2 === letter.end
    );
    const written2 = isLetter ? writtenWith(typed, [letter]) : void 0;
    const [piece] = written2?.pieces ?? [];
    if (written2 === void 0 || piece === void 0 || piece.words.end - piece.words.start !== 1) {
      return null;
    }
    const read2 = readingOf(written2.text);
    const { length } = written2.text.slice(piece.start, piece.end);
    const moved = nodes.map(({ name: name2, start: start2, end: end2 }) => ({
      name: name2,
      start: start2 >= caret ? start2 + length : start2,
      end: end2 > caret ? end2 + length : end2
    }));
    const isMoved = (node) => moved.some(
      ({ name: name2, start: start2, end: end2 }) => name2 === node.name && start2 === node.start && end2 === node.end
    );
    const completed = read2.containers.filter(
      (one) => one.name !== "Link" && contains(one.words, piece) && !isMoved(one)
    );
    const isCompleted = ({ name: name2, start: start2, end: end2 }) => completed.some(
      (one) => name2 === one.name && start2 === one.start && end2 === one.end || phraseMarks.test(name2) && (start2 === one.start && end2 === one.words.start || start2 === one.words.end && end2 === one.end)
    );
    const others = outside([piece], read2.nodes).filter((node) => !isCompleted(node));
    const isRight = pieceChecker(read2)(piece) && isSame2(blocksOf3(outside([piece], read2.nodes)), blocksOf3(movedNodes(typed, written2))) && isSame2(fixedOf(others), fixedOf(moved));
    const { start, end } = piece.words;
    const result = caretAt(start, written2.text.slice(0, start) + written2.text.slice(end));
    return isRight && emptyCodeAround(readingOf(result.text), start) !== null ? result : null;
  }
  function blocksOf3(nodes) {
    return nodes.filter(({ name: name2 }) => aroundWords.test(name2));
  }
  function fixedOf(nodes) {
    return nodes.filter(({ name: name2 }) => !aroundWords.test(name2) || lineMark.test(name2));
  }
  function caretAt(caret, text) {
    return { text, start: caret, end: caret };
  }
  function isAt({ start, end }, position) {
    return start <= position && position <= end;
  }
  function caretInWords({ text, codes, blocks, gaps, nodes }, position) {
    if (codes.some((code) => isAt(code, position))) {
      return position;
    }
    const marks = nodes.filter(({ name: name2 }) => phraseMarks.test(name2));
    const atom = [...marksOf(text).atoms, ...marks].find(
      ({ start, end }) => start < position && position < end
    );
    const lineStart = startOfLine(text, position);
    const wordsStart = wordsFinder(text)(lineStart);
    const block = blocks.find((one) => isAt(one, position));
    const closing = gaps.find(
      ({ name: name2, start, end }) => name2 === "HeaderMark" && block !== void 0 && text.slice(end, block.end).trim() === "" && start <= position
    );
    const beforeClosing = closing && text.slice(0, closing.start).trimEnd().length;
    const lineBreak = gaps.find(
      ({ name: name2, start, end }) => name2 === "HardBreak" && start < position && position < end
    );
    const caret = Math.max(beforeClosing ?? lineBreak?.start ?? atom?.end ?? position, wordsStart);
    if (text.startsWith("\r\n", caret - 1)) {
      return caret - 1;
    }
    return isInsideCharacter(text, caret) ? caret + 1 : caret;
  }
  function emptyCodeAround({ text, codes }, caret) {
    const isInCode = [...codes, ...marksOf(text).untouchable].some(
      ({ start, end }) => start < caret && caret < end
    );
    if (isInCode || text[caret - 1] !== "`" || text[caret] !== "`") {
      return null;
    }
    const typed = readingOf(`${text.slice(0, caret)}x${text.slice(caret)}`);
    const code = typed.codes.find(({ words }) => words.start === caret && words.end === caret + 1);
    return code === void 0 ? null : { start: code.start, end: code.end - 1 };
  }
  function readingOf(text) {
    const codes = [];
    const containers3 = [];
    const atoms = [];
    const gaps = [];
    const blocks = [];
    const nodes = [];
    const { tree, addresses } = contentTree(text);
    tree.iterate({
      enter: ({ name: name2, from, to, node }) => {
        const range = { name: name2, start: from, end: to };
        nodes.push(range);
        const words = wrappedWords(node);
        if (words !== null) {
          containers3.push({ ...range, words });
        } else if (name2 === "InlineCode") {
          codes.push(codeOf(text, node));
        } else if (atomNames.has(name2)) {
          atoms.push(range);
        } else if (gapNames.has(name2)) {
          gaps.push(range);
        } else if (blockNames.test(name2)) {
          blocks.push(range);
        }
      }
    });
    return { text, codes, containers: containers3, atoms, gaps, blocks, nodes, addresses };
  }
  function codeOf(text, { from, to, firstChild }) {
    const fence = (firstChild?.to ?? from) - from;
    const inside = text.slice(from + fence, to - fence);
    const isPadded = /^ [^]* $/.test(inside) && inside.trim() !== "";
    const padding = isPadded ? 1 : 0;
    return {
      start: from,
      end: to,
      fence,
      words: { start: from + fence + padding, end: to - fence - padding }
    };
  }
  function selectedPieces(reading, selected) {
    const { text } = reading;
    const { addresses } = marksOf(text);
    const piecesOf = pieceFinder(reading);
    const whole = {
      start: selected.start - (isInsideCharacter(text, selected.start) ? 1 : 0),
      end: selected.end + (isInsideCharacter(text, selected.end) ? 1 : 0)
    };
    return wordLines(text).map((line) => overlapOf(line, whole)).filter((line) => isFilled(line) && !addresses.some((address) => overlaps(address, line))).flatMap(piecesOf);
  }
  function pieceFinder({
    text,
    atoms,
    containers: containers3,
    gaps
  }) {
    const atomsIn = finderOfThoseOver(atoms);
    const containersIn = finderOfThoseOver(containers3);
    const gapsIn = finderOfThoseOver(gaps);
    return (line) => {
      const whole = spanOf(line, atomsIn(line));
      const crossed = containersIn(whole).filter((one) => !contains(whole, one));
      let pieces = [whole];
      for (const one of crossed) {
        pieces = pieces.flatMap((piece) => [...cut(piece, one), overlapOf(piece, one.words)]);
      }
      for (const gap of gapsIn(whole)) {
        pieces = pieces.flatMap(
          (piece) => gap.name === "Image" && contains(piece, gap) && !contains(gap, trimmed(text, piece)) ? [piece] : cut(piece, gap)
        );
      }
      return pieces.map((piece) => trimmed(text, piece)).filter(isFilled).sort((one, other) => one.start - other.start);
    };
  }
  function trimmed(text, { start, end }) {
    const words = text.slice(start, end);
    const from = start + words.length - words.trimStart().length;
    return { start: from, end: Math.max(from, start + words.trimEnd().length) };
  }
  function codedIn({ text, codes, containers: containers3 }) {
    const codesAt = finderOfThoseOver(codes);
    const isWord = new Uint8Array(text.length).fill(1);
    containers3.forEach(({ start, end, words }) => {
      isWord.fill(0, start, words.start).fill(0, words.end, end);
    });
    codes.forEach(({ start, end }) => isWord.fill(0, start, end));
    return ({ start, end }) => {
      if (codesAt({ start, end }).length === 0) {
        return false;
      }
      for (let position = start; position < end; position += 1) {
        if (isWord[position] === 1 && /\S/.test(text.charAt(position))) {
          return false;
        }
      }
      return true;
    };
  }
  function codesIn({ codes }, pieces) {
    return [...new Set(pieces.flatMap(finderOfThoseOver(codes)))];
  }
  function unwrapped({ text }, sources) {
    const pieces = [];
    let result = "";
    let copied = 0;
    for (const { start, end, words } of sources) {
      result += text.slice(copied, start);
      const range = { start: result.length, end: result.length + words.end - words.start };
      pieces.push({ ...range, words: range, fence: 0 });
      result += text.slice(words.start, words.end);
      copied = end;
    }
    return { text: result + text.slice(copied), pieces, sources };
  }
  function selectionWhenRight(reading, written2) {
    const { text, pieces } = written2;
    const read2 = readingOf(text);
    const [first] = pieces;
    const last = pieces.at(-1);
    const isRight = first !== void 0 && last !== void 0 && pieces.every(pieceChecker(read2)) && isSame2(outside(pieces, read2.nodes), movedNodes(reading, written2));
    return isRight ? { text, start: first.words.start, end: last.words.end } : null;
  }
  function failingIn(reading, written2, selected) {
    const { text, pieces, sources } = written2;
    const read2 = readingOf(text);
    const isRead = pieceChecker(read2);
    const nodesBefore = movedNodes(reading, written2);
    const nodesAfter = outside(pieces, read2.nodes);
    const before = byLine(text, nodesBefore);
    const after = byLine(text, nodesAfter);
    const changedAt = finderOfThoseOver(changed(nodesBefore, nodesAfter));
    const marksAt = finderOfThoseOver(read2.nodes.filter(({ name: name2 }) => lineMark.test(name2)));
    const unhiding = finderOfThoseOver(unhidingUses(reading, read2));
    const hiding = finderOfThoseOver(hidingUses(reading, read2));
    const startsBlock = pieces.map(
      (piece) => marksAt(piece).length > 0 && changedAt(piece).length > 0
    );
    const isWrong = startsBlock.includes(true) ? startsBlock : pieces.map((piece, index) => {
      const lines = [startOfLine(text, piece.start), startOfLine(text, piece.end)];
      return !isRead(piece) || unhiding(sources[index] ?? piece).length > 0 || hiding(piece).length > 0 || lines.some((line) => before.get(line) !== after.get(line));
    });
    const sourcesAt = finderOfThoseOver(
      sources.map(({ start, end }, index) => ({ start, end, index }))
    );
    return selected.filter((one) => sourcesAt(one).some(({ index }) => isWrong[index]));
  }
  function unhidingUses(before, after) {
    return byStart2(addressesOnlyIn(before, after).flatMap(({ uses }) => rangesOf(uses.slice(-1))));
  }
  function hidingUses(before, after) {
    return byStart2(addressesOnlyIn(after, before).flatMap(({ uses }) => rangesOf(uses)));
  }
  function addressesOnlyIn(one, other) {
    const labels = new Set(other.addresses.map(({ label }) => label));
    return one.addresses.filter(({ label }) => !labels.has(label));
  }
  function rangesOf(parts) {
    return parts.map(({ from, to }) => ({ start: from, end: to }));
  }
  function byStart2(ranges) {
    return [...ranges].sort((one, other) => one.start - other.start);
  }
  function changed(one, other) {
    const [inOne, inOther] = [new Set(one.map(shown)), new Set(other.map(shown))];
    return byStart2([
      ...one.filter((node) => !inOther.has(shown(node))),
      ...other.filter((node) => !inOne.has(shown(node)))
    ]);
  }
  function isSame2(one, other) {
    return one.map(shown).join() === other.map(shown).join();
  }
  function byLine(text, nodes) {
    const lines = /* @__PURE__ */ new Map();
    for (const node of nodes) {
      const line = startOfLine(text, node.start);
      lines.set(line, `${lines.get(line) ?? ""}${shown(node)},`);
    }
    return lines;
  }
  function shown({ name: name2, start, end }) {
    return [name2, start, end].join(" ");
  }
  function pieceChecker({ text, codes, nodes }) {
    const read2 = new Set(codes.map(({ start, end, fence }) => [start, end, fence].join()));
    const marksAt = finderOfThoseOver(
      nodes.filter(({ name: name2 }) => lineMark.test(name2) || name2 === "TaskMarker")
    );
    const lengthOf = (range) => text.slice(range.start, range.end).replace(/\s/g, "").length;
    return (piece) => {
      const { start, end, fence } = piece;
      if (fence > 0) {
        return read2.has([start, end, fence].join());
      }
      const marks = marksAt(piece).map((mark) => overlapOf(mark, piece));
      const marked = marks.reduce((length, mark) => length + lengthOf(mark), 0);
      return lengthOf(piece) > marked;
    };
  }
  function outside(pieces, nodes) {
    const piecesAt = finderOfThoseOver(pieces);
    return nodes.filter(
      (node) => wordless.test(node.name) || !piecesAt(node).some((piece) => contains(piece, node))
    );
  }
  function movedNodes({ nodes }, { text, pieces, sources }) {
    const sourceEnds = sources.map(({ end }) => end);
    const moved = (position) => {
      const before = firstFrom(sourceEnds, position + 1);
      return position + (pieces[before - 1]?.end ?? 0) - (sources[before - 1]?.end ?? 0);
    };
    const unwrapped2 = pieces.filter(({ fence }) => fence === 0);
    const starts = new Set(unwrapped2.map(({ start }) => start));
    const ends = new Set(unwrapped2.map(({ end }) => end));
    const startOf = (name2, start) => {
      if (/^(?:Paragraph|SetextHeading\d)$/.test(name2) && starts.has(start)) {
        return start + (/^\s*/.exec(text.slice(start))?.[0].length ?? 0);
      }
      return name2 === "HardBreak" && ends.has(start) && text[start] === " " ? text.slice(0, start).trimEnd().length : start;
    };
    return outside(sources, nodes).map(({ name: name2, start, end }) => ({
      name: name2,
      start: startOf(name2, moved(start)),
      end: moved(end)
    }));
  }
  function writtenWith(reading, pieces) {
    const { text } = reading;
    const codesAt = finderOfThoseOver(reading.codes);
    const blocksAt = finderOfThoseOver(reading.blocks);
    const sources = sourcesOf(reading, pieces);
    const loose = looseBackticks(reading);
    const codes = [];
    let result = "";
    let copied = 0;
    let blockStart = 0;
    let nextLoose = 0;
    let looseBefore = /* @__PURE__ */ new Set();
    const passLoose = (end, isCode) => {
      for (; (loose[nextLoose]?.start ?? Infinity) < end; nextLoose += 1) {
        const { start, end: looseEnd } = loose[nextLoose] ?? { start: 0, end: 0 };
        if (start >= blockStart && !isCode) {
          looseBefore.add(looseEnd - start);
        }
      }
    };
    for (const source of sources) {
      const start = blocksAt(source)[0]?.start ?? source.start;
      if (start !== blockStart) {
        blockStart = start;
        looseBefore = /* @__PURE__ */ new Set();
      }
      passLoose(source.start, false);
      passLoose(source.end, true);
      result += text.slice(copied, source.start);
      const inside = codesAt(source);
      const { written: written2, words, fence } = source.isCode ? asWritten(text, inside[0] ?? { ...source, words: source, fence: 0 }) : fenced(wordsIn(text, source, inside), looseBefore);
      codes.push({
        start: result.length,
        end: result.length + written2.length,
        words: { start: result.length + words.start, end: result.length + words.end },
        fence
      });
      result += written2;
      copied = source.end;
    }
    return { text: result + text.slice(copied), pieces: codes, sources };
  }
  function asWritten(text, { start, end, words, fence }) {
    return {
      written: text.slice(start, end),
      words: { start: words.start - start, end: words.end - start },
      fence
    };
  }
  function fenced(words, looseBefore) {
    const taken = /* @__PURE__ */ new Set([...looseBefore, ...[...words.matchAll(/`+/g)].map(([run]) => run.length)]);
    let fence = 1;
    while (taken.has(fence)) {
      fence += 1;
    }
    const isPadded = /^`|`$|^[ \n][^]*[ \n]$/.test(words);
    const opening = "`".repeat(fence) + (isPadded ? " " : "");
    const closing = (isPadded ? " " : "") + "`".repeat(fence);
    return {
      written: opening + words + closing,
      words: { start: opening.length, end: opening.length + words.length },
      fence
    };
  }
  function wordsIn(text, range, codes) {
    let words = "";
    let copied = range.start;
    for (const code of codes) {
      words += text.slice(copied, code.start) + text.slice(code.words.start, code.words.end);
      copied = code.end;
    }
    return words + text.slice(copied, range.end);
  }
  function sourcesOf(reading, pieces) {
    const isCoded = codedIn(reading);
    const codesAt = finderOfThoseOver(reading.codes);
    const added = pieces.filter((piece) => !isCoded(piece)).map(({ start, end }) => {
      const touched = codesAt({ start: start - 1, end: end + 1 });
      return { ...spanOf({ start, end }, touched), isCode: false };
    });
    const kept = codesIn(reading, pieces.filter(isCoded)).map(({ start, end }) => ({
      start,
      end,
      isCode: true
    }));
    const sources = [];
    for (const source of [...added, ...kept].sort((one, other) => one.start - other.start)) {
      const last = sources.at(-1);
      if (last !== void 0 && source.start < last.end) {
        const end = Math.max(last.end, source.end);
        sources[sources.length - 1] = { start: last.start, end, isCode: false };
      } else {
        sources.push(source);
      }
    }
    return sources;
  }
  function looseBackticks({ text, codes }) {
    const codesAt = finderOfThoseOver(codes);
    return [...text.matchAll(/\\[^]|`+/g)].filter(([run]) => run.startsWith("`")).map(({ index, 0: run }) => ({ start: index, end: index + run.length })).filter((run) => codesAt(run).length === 0);
  }

  // src/linePrefixes.ts
  var widestIndent3 = 3;
  function prefixLines(selection, prefix) {
    const { text, start, end } = selection;
    const firstLine = startOfLine(text, start);
    const endsAfterLine = end > start && text[end - 1] === "\n";
    const lastLineEnd = endOfLine2(text, endsAfterLine ? end - 1 : end);
    const isOneLine = !text.slice(firstLine, lastLineEnd).includes("\n");
    const isHeading = prefix(1, "").startsWith("#");
    const kind = markerKind(prefix(1, ""));
    const isTaskList = kind === taskMarkerOf("");
    const lines = wordLines(text).filter((line) => line.end >= firstLine && line.end <= lastLineEnd).map((line) => markedLine(text, { start: startOfLine(text, line.end), end: line.end })).filter((line) => isOneLine || line.markers + line.words.trim() !== "").filter((line) => !isUnderline(text, line)).filter((line) => isHeading || !isCodeOutsideItem(text, line, firstLine)).map((line) => isTaskList && markerKind(line.markers) !== kind ? withAllMarkers(line) : line).filter((line) => !isTaskList || !startsWithQuote(line));
    if (lines.length === 0) {
      return selection;
    }
    const change = {
      selected: { start: firstLine, end: lastLineEnd },
      lines: new Map(lines.map((line) => [line.start, line])),
      kind,
      prefix: lines.every((line) => markerKind(line.markers) === kind) ? null : prefix
    };
    const changed2 = changedLines(text, change, /* @__PURE__ */ new Map());
    const widest = change.prefix === null ? widestColumns(changed2) : /* @__PURE__ */ new Map();
    return selectionIn(widest.size === 0 ? changed2 : changedLines(text, change, widest), selection);
  }
  function isUnderline(text, { start, markers: markers4, words }) {
    const lineAbove = text.slice(startOfLine(text, start - 1), Math.max(0, start - 1));
    const isDashes = /^-+\s*$/.test(words) && lineAbove.trim() !== "";
    return markers4 === "" && (isDashes || /^=+\s*$/.test(words));
  }
  function isCodeOutsideItem(text, line, firstLine) {
    if (line.markers !== "" || columnIn(line, line.quotes.length) <= widestIndent3) {
      return false;
    }
    const isInSelectedItem = marksOf(text).others.some(
      ({ name: name2, start, end }) => name2 === "ListItem" && firstLine <= start && start < line.start && line.start < end
    );
    return isInSelectedItem && startsParagraph(text, line);
  }
  function startsParagraph(text, line) {
    let { start } = line;
    while (start > 0) {
      const end = start - 1;
      start = startOfLine(text, end);
      const { markers: markers4, words } = markedLine(text, { start, end });
      if (markers4 !== "" || words.trim() === "") {
        return markers4 === "";
      }
    }
    return false;
  }
  function changedLines(text, change, widest) {
    const { selected, lines } = change;
    const items = marksOf(text).others.filter(({ name: name2 }) => name2 === "ListItem");
    const itemsByLine = new Map([...lines.keys()].map((start) => [start, []]));
    for (const item of items) {
      itemsByLine.get(startOfLine(text, item.start))?.push(item);
    }
    const holders = [wholeOf2(0), ...itemsAround(text, items, selected.start)];
    const last = [...itemsByLine.values()].flat().reduce((end2, item) => Math.max(end2, item.end), 0);
    const end = endOfLine2(text, Math.max(selected.end, last));
    let result = text.slice(0, selected.start);
    const changed2 = [];
    for (let start = selected.start; start <= end; ) {
      const before = { start, end: endOfLine2(text, start) };
      const line = lines.get(start);
      const head = line === void 0 ? movedLine(markedLine(text, before), holders) : prefixedLine(line, change, holders, itemsByLine.get(start) ?? [], widest.get(start));
      const after = { start: result.length, end: result.length + head.written.length };
      changed2.push({
        before,
        beforeWords: before.end - before.start - (head.written.length - head.afterWords),
        after,
        afterWords: head.afterWords,
        hasPrefixChanged: line !== void 0
      });
      result += head.written + text.slice(before.end, before.end + 1);
      start = before.end + 1;
    }
    return { text: result + text.slice(end + 1), change, lines: changed2 };
  }
  function prefixedLine(line, { kind, prefix }, holders, items, widest = Infinity) {
    const depth = line.quotes.length;
    leaveHolders(line, holders);
    const moved = movedWith(line, holders);
    if ((holders.at(-1)?.depth ?? 0) < depth) {
      holders.push(wholeOf2(depth));
    }
    const holder = holders.at(-1) ?? wholeOf2(depth);
    const old = firstMarker(line.markers);
    const kept = markerKind(line.markers) === kind ? line.markers.slice(old.length) : "";
    const column = columnIn(line, depth);
    if (prefix === null) {
      return writtenLine(indentedTo(line, depth, Math.min(column, widest)), kept);
    }
    if (kind.startsWith("#")) {
      return headingLine(moved, holder, prefix(1, line.markers) + kept);
    }
    holder.items += 1;
    const marker = prefix(holder.items, line.markers);
    const movedColumn = column + holder.newColumn - holder.column;
    const newColumn = clamp(movedColumn, holder.newColumn, holder.newColumn + widestIndent3);
    const width = markerWidth(marker, line.words);
    const oldWidths = kept === "" ? listMarkerWidths(line) : [markerWidth(old, line.words)];
    for (const [index, oldWidth] of (oldWidths.length > 0 ? oldWidths : [width]).entries()) {
      holders.push({
        depth,
        column: column + oldWidth,
        newColumn: newColumn + width,
        end: items[index]?.end ?? 0,
        items: 0
      });
    }
    return writtenLine(indentedTo(moved, depth, newColumn), marker + kept);
  }
  function headingLine(line, holder, marker) {
    const column = columnIn(line, line.quotes.length);
    const isCode = column > holder.newColumn + widestIndent3;
    const before = isCode ? " ".repeat(holder.newColumn) : line.indent;
    const spaces = isCode ? " ".repeat(column - holder.newColumn) : "";
    return writtenLine(
      { ...line, indent: before, words: spaces + line.words },
      marker,
      line.markers === "" ? 0 : spaces.length
    );
  }
  function writtenLine(line, markers4, spaces = 0) {
    const head = line.quotes.join("") + line.indent + markers4;
    return { written: head + line.words, afterWords: head.length + spaces };
  }
  function movedLine(line, holders) {
    const isBlank = line.markers + line.words.trim() === "";
    const around = holders.filter((one) => line.start < one.end && holds(one, line));
    return writtenLine(isBlank ? line : movedWith(line, around), line.markers);
  }
  function movedWith(line, holders) {
    const innermost2 = new Map(holders.map((holder) => [holder.depth, holder]));
    return [...innermost2.values()].reduce(
      (moved, { depth, column, newColumn }) => indentedTo(moved, depth, columnIn(line, depth) + newColumn - column),
      line
    );
  }
  function leaveHolders(line, holders) {
    const left = holders.findIndex(
      (holder) => !holds(holder, line) || holder.end > 0 && holder.end <= line.start
    );
    if (left > 0) {
      holders.length = left;
    }
  }
  function holds({ depth, column }, line) {
    return depth <= line.quotes.length && columnIn(line, depth) >= column;
  }
  function wholeOf2(depth) {
    return { depth, column: 0, newColumn: 0, end: 0, items: 0 };
  }
  function itemsAround(text, items, position) {
    return items.filter(({ start, end }) => start < position && position < end).map(({ start, end }) => {
      const lineStart = startOfLine(text, start);
      const { quotes } = markedLine(text, { start: lineStart, end: start });
      const { indent, markers: markers4, words } = markedLine(text, { start, end: endOfLine2(text, start) });
      const before = widthOf(text.slice(lineStart, start + indent.length));
      const inQuotes = before - widthOf(quotes.join(""));
      const column = inQuotes + markerWidth(firstMarker(markers4), words);
      return { depth: quotes.length, column, newColumn: column, end, items: 0 };
    });
  }
  function widestColumns({ text, lines }) {
    const blocks = marksOf(text).others.filter(({ name: name2 }) => name2 === "CodeBlock");
    return new Map(
      lines.filter(({ hasPrefixChanged }) => hasPrefixChanged).flatMap(({ before, after }) => {
        const block = blocks.find(({ start, end }) => start < after.end && after.start < end);
        if (block === void 0) {
          return [];
        }
        const lineStart = startOfLine(text, block.start);
        const { quotes } = markedLine(text, { start: lineStart, end: block.start });
        const column = block.start - lineStart - quotes.join("").length;
        return [[before.start, column - 1]];
      })
    );
  }
  function selectionIn({ text, change, lines }, { start, end }) {
    const { selected, prefix } = change;
    if (start !== end) {
      const last = lines.find(({ before: before2 }) => before2.end === selected.end);
      return { text, start: selected.start, end: last?.after.end ?? selected.end };
    }
    const line = lines[0];
    if (line === void 0) {
      return { text, start, end };
    }
    const { before, beforeWords: beforeWords2, after, afterWords } = line;
    const position = start - before.start;
    const isInWords = position >= beforeWords2;
    const inHead = prefix === null ? Math.min(position, afterWords) : afterWords;
    const caret = after.start + (isInWords ? position - beforeWords2 + afterWords : inHead);
    return { text, start: caret, end: caret };
  }
  function endOfLine2(text, position) {
    const end = text.indexOf("\n", position);
    return end < 0 ? text.length : end;
  }
  function clamp(value, least, most) {
    return Math.min(Math.max(value, least), most);
  }

  // src/link.ts
  var addressToType = "url";
  var mostCharacters5 = 1e7;
  var mailAddress = {
    address: /^[^\s@/?#:]+@[^\s@/?#]+\.(?:[\p{L}\p{M}]{2,}|xn--[a-z\d-]+)$/iu,
    before: "mailto:"
  };
  var siteAddress = { address: /^www\.\S+$/i, before: "https://" };
  var fileAddresses = [
    siteAddress.address,
    /^[a-z][a-z\d+.-]*:\/\/\S+$/i,
    // A file on the same site.
    /^\.{0,2}\/\S+$/,
    // A site or a file without the rest of its address, as in `example.com/a` or `readme.md`.
    /^[\p{L}\p{M}\p{N}_-]+(?:\.[\p{L}\p{M}\p{N}_-]+)*\.(?:[\p{L}\p{M}]{2,}|xn--[a-z\d-]+)(?::\d+)?(?:[/?#]\S*)?$/iu
  ];
  var linkKind = {
    name: "Link",
    opening: "[",
    wordsToType: "text",
    addresses: [mailAddress.address, ...fileAddresses, /^(?:mailto|tel):\S+$/i, /^#\S+$/],
    takesAutolinks: true
  };
  var pictureKind = {
    name: "Image",
    opening: "![",
    wordsToType: "alt text",
    addresses: [
      ...fileAddresses,
      /^data:image\/\S+$/i,
      // A file that is a picture, also in a folder or with other signs in its name, as in `img/kira@2x.png`.
      /^[^\s:?#*`<>[\]\\]+\.(?:apng|avif|gif|jpe?g|png|svg|webp)(?:[?#]\S*)?$/i
    ],
    takesAutolinks: false
  };
  var inline = /^(?:Emphasis|StrongEmphasis|EmphasisMark|Strikethrough|StrikethroughMark|Escape|Entity|InlineCode|CodeMark|Autolink|Link|LinkMark|LinkLabel|LinkTitle|Image|URL|HTMLTag|Comment|ProcessingInstruction|HardBreak)$/;
  var canChange = /^(?:Paragraph|HardBreak)$/;
  var phrases = /^(?:Emphasis|StrongEmphasis|EmphasisMark|Strikethrough|StrikethroughMark)$/;
  function toggleLink(pressed) {
    return toggle(linkKind, pressed);
  }
  function toggleImage(pressed) {
    return toggle(pictureKind, pressed);
  }
  function toggle(kind, pressed) {
    const selection = withWholeCharacters(pressed);
    const { text, start, end } = selection;
    const links = linksIn(kind, selection).filter(
      (link) => start === end ? link.start < start && start < link.end : overlaps(link, selection)
    );
    if (links.length === 0) {
      return withLink(kind, selection) ?? pressed;
    }
    const removable = links.filter(({ keeps }) => keeps !== "everything");
    if (removable.length === 0) {
      return pressed;
    }
    const removed = pressedWherePossible(
      { textLength: text.length, mostCharacters: mostCharacters5 },
      removable,
      (some) => withoutLinks(selection, some),
      (some) => linksToKeep(text, some)
    );
    return removed?.selection ?? pressed;
  }
  function linksIn(kind, selection) {
    const links = [];
    const { tree, misread } = contentTree(selection.text);
    tree.iterate({
      enter: ({ name: name2, from, node }) => {
        const link = name2 === kind.name && !misread.has(from) ? linkOf(kind, selection, node) : null;
        if (link !== null) {
          links.push(link);
        }
        return name2 !== "Image";
      }
    });
    return links;
  }
  function linkOf(kind, { text, end }, node) {
    const [open, close] = node.getChildren("LinkMark");
    if (open === void 0 || close === void 0) {
      return null;
    }
    const whole = { start: node.from, end: node.to };
    const words = { start: open.to, end: close.from };
    const target = node.getChild("URL");
    const written2 = text.slice(words.start, words.end);
    const hasWords = /[^ \t\r\n]/.test(written2) && written2 !== kind.wordsToType;
    if (target === null && !hasWords && /^\[[^\]]/.test(text.slice(close.to, node.to))) {
      return { ...whole, kept: whole, keeps: "everything" };
    }
    if (target === null || hasWords) {
      return { ...whole, kept: words, keeps: "words" };
    }
    const isInBrackets = text[target.from] === "<";
    const kept = {
      start: target.from + (isInBrackets ? 1 : 0),
      end: target.to - (isInBrackets ? 1 : 0)
    };
    if (text.slice(kept.start, kept.end) !== addressToType) {
      return { ...whole, kept, keeps: "address" };
    }
    return end > words.end ? { ...whole, kept: words, keeps: "words" } : { ...whole, kept: { start: node.from, end: node.from }, keeps: "nothing" };
  }
  function withLink(kind, selection) {
    const { text } = selection;
    const words = wordsSelected(selection);
    const autolink = autolinkAround(kind, text, words);
    const range = autolink ?? words;
    const selected = autolink === void 0 ? text.slice(words.start, words.end) : text.slice(autolink.start + 1, autolink.end - 1);
    const isAddress = autolink !== void 0 || kind.addresses.some((address) => address.test(selected)) && !holds2(text, words, /^(?:InlineCode|Image)$/);
    const target = isAddress ? addressAsWritten(finished(kind, selected, autolink !== void 0)) : addressToType;
    if (target === null || autolink === void 0 && holds2(text, words, /^(?:Link|Autolink)$/)) {
      return null;
    }
    const { start, end } = range;
    const hasWords = !isAddress && selected !== "";
    const shown2 = hasWords ? selected : kind.wordsToType;
    const written2 = `${kind.opening}${shown2}](${target})`;
    const linkEnd = start + written2.length;
    const shownStart = start + kind.opening.length;
    const typed = hasWords ? { start: linkEnd - 1 - target.length, end: linkEnd - 1 } : { start: shownStart, end: shownStart + shown2.length };
    const result = { text: text.slice(0, start) + written2 + text.slice(end), ...typed };
    const link = linksIn(kind, result).find((one) => one.start === start && one.end === linkEnd);
    if (link === void 0) {
      return null;
    }
    const isRight = isAddress ? changesNothingOutside(text, range, result.text, link) : changesOnlyLinks(result.text, [link], text) && (hasWords || changesNothingAround(start, text, link, result.text));
    return isRight ? result : null;
  }
  function changesNothingOutside(text, address, linked, link) {
    const growth = link.end - address.end;
    const isAround2 = (range, node) => [node.start, node.end].every((place) => place <= range.start || range.end <= place);
    const before = nodesOf(text).filter((node) => !contains(address, node));
    const after = nodesOf(linked).filter((node) => !contains(link, node));
    const placeIn = (place) => place < link.end ? place : place - growth;
    return before.every((node) => isAround2(address, node)) && after.every((node) => isAround2(link, node)) && JSON.stringify(before) === JSON.stringify(
      after.map(({ name: name2, start, end }) => ({ name: name2, start: placeIn(start), end: placeIn(end) }))
    );
  }
  function changesNothingAround(caret, text, link, linked) {
    const length = link.end - link.start;
    const startWithout = (start) => start <= caret ? start : Math.max(caret, start - length);
    const before = nodesOf(text).filter((node) => !canChange.test(node.name) && !isEmptyPhrase(text, node, caret)).map(({ name: name2, start }) => `${name2} ${start}`);
    const after = nodesOf(linked).filter((node) => !canChange.test(node.name) && !contains(link, node)).map((node) => ({
      place: `${node.name} ${startWithout(node.start)}`,
      isPhrase: phrases.test(node.name)
    }));
    const placesBefore = new Set(before);
    const placesAfter = new Set(after.map(({ place }) => place));
    return before.every((place) => placesAfter.has(place)) && after.every(({ place, isPhrase }) => isPhrase || placesBefore.has(place));
  }
  function isEmptyPhrase(text, { name: name2, start, end }, caret) {
    return name2 === "HorizontalRule" && /^(?:\*{4}|\*{6})$/.test(text.slice(start, end)) && caret - start === end - caret;
  }
  function holds2(text, words, names) {
    return nodesOf(text).some((node) => names.test(node.name) && contains(words, node));
  }
  function autolinkAround(kind, text, words) {
    return marksOf(text).others.find(
      (one) => one.name === "Autolink" && contains(one, words) && contains(words, { start: one.start + 1, end: one.end - 1 }) && (kind.takesAutolinks || kind.addresses.some((address) => address.test(text.slice(one.start + 1, one.end - 1))))
    );
  }
  function wordsSelected({ text, start, end }) {
    const startOfWords = wordsFinder(text);
    const afterMarkers = (position) => {
      const from = position + (/^[ \t\r\n]*/.exec(text.slice(position, end))?.[0].length ?? 0);
      const words = Math.max(from, startOfWords(startOfLine(text, from)));
      const notBlank = text.slice(from, words).search(/[^\S \t\n]/);
      return notBlank < 0 ? words : from + notBlank;
    };
    const firstLine = afterMarkers(start);
    let firstWord = firstLine;
    while (firstWord < end && "\r\n".includes(text.charAt(firstWord))) {
      firstWord = afterMarkers(firstWord);
    }
    const wordsStart = firstWord < end ? firstWord : firstLine;
    const lastWord = endOfWordsAbove(text, end);
    const closing = marksOf(text).others.find(
      (one) => one.name === "HeaderMark" && one.start < lastWord && lastWord <= one.end
    );
    let wordsEnd = endOfWordsAbove(text, closing?.start ?? lastWord);
    let lastLine = startOfLine(text, wordsEnd);
    while (lastLine > wordsStart && startOfWords(lastLine) >= wordsEnd) {
      wordsEnd = endOfWordsAbove(text, lastLine);
      lastLine = startOfLine(text, wordsEnd);
    }
    return { start: wordsStart, end: Math.max(wordsStart, wordsEnd) };
  }
  function finished(kind, address, isAutolink) {
    if (isAutolink) {
      const literal2 = address.replace(/\\|&(?=#?\w+;)/g, "\\$&");
      return /^[a-z][a-z\d+.-]+:/i.test(literal2) ? literal2 : `mailto:${literal2}`;
    }
    const isMail = kind.name === "Link" && mailAddress.address.test(address);
    const unfinished = isMail ? mailAddress : siteAddress;
    return unfinished.address.test(address) ? `${unfinished.before}${address}` : address;
  }
  function addressAsWritten(selected) {
    if (hasPairedParentheses(selected)) {
      return selected;
    }
    return /[<>]/.test(selected) ? null : `<${selected}>`;
  }
  function withoutLinks(selection, links) {
    const { text } = selection;
    const edits = links.flatMap((link) => editsOf(link));
    const written2 = edited(text, edits);
    const { before, after } = readingsOf(text, links, written2);
    const isRight = JSON.stringify(before) === JSON.stringify(withoutNewBoxes(after, before));
    if (!isRight || !isSameWithoutUntyped(text, links, written2)) {
      return null;
    }
    const moved = moverOver(edits);
    if (selection.start === selection.end) {
      const caret = moved(selection.start);
      return { text: written2, start: caret, end: caret };
    }
    const first = links.find((link) => link.start <= selection.start && selection.start < link.end);
    const last = links.find((link) => link.start < selection.end && selection.end <= link.end);
    return {
      text: written2,
      start: moved(first?.start ?? selection.start),
      end: moved(last?.end ?? selection.end)
    };
  }
  function isSameWithoutUntyped(text, links, written2) {
    const last = links.at(-1);
    if (last?.keeps !== "nothing") {
      return true;
    }
    const others = links.slice(0, -1).flatMap(editsOf);
    const start = moverOver(others)(last.start);
    const link = { start, end: start + last.end - last.start };
    return changesNothingAround(start, written2, link, edited(text, others));
  }
  function linksToKeep(text, links) {
    const { before, after, typed, moved } = readingsOf(
      text,
      links,
      edited(text, links.flatMap(editsOf))
    );
    const starts = links.map(({ start }) => moved(start));
    const kept = new Set(lastUsesOfAddresses(text, links));
    const last = links.at(-1);
    if (last !== void 0 && !isSameWithoutUntyped(text, [last], edited(text, editsOf(last)))) {
      kept.add(last);
    }
    for (const { start } of innermost(differencesOf(before, withoutNewBoxes(after, before)))) {
      const next = firstFrom(starts, start + 1);
      const line = startOfLine(typed, start);
      const beside = [next - 1, next].find(
        (index) => startOfLine(typed, starts[index] ?? typed.length + 1) === line
      );
      const link = beside === void 0 ? void 0 : links[beside];
      if (link !== void 0) {
        kept.add(link);
      }
    }
    return [...kept];
  }
  function lastUsesOfAddresses(text, links) {
    const byStart3 = new Map(links.map((link) => [link.start, link]));
    return contentTree(text).addresses.flatMap(({ uses }) => {
      const users = uses.map(({ from }) => byStart3.get(from));
      const last = users.at(-1);
      return last === void 0 || users.includes(void 0) ? [] : [last];
    });
  }
  function differencesOf(before, after) {
    const placesOf = (nodes) => new Set(nodes.map(({ name: name2, start }) => `${name2} ${start}`));
    const placesBefore = placesOf(before);
    const placesAfter = placesOf(after);
    return [
      ...before.filter(({ name: name2, start }) => !placesAfter.has(`${name2} ${start}`)),
      ...after.filter(({ name: name2, start }) => !placesBefore.has(`${name2} ${start}`))
    ].sort((one, other) => one.start - other.start || other.end - one.end);
  }
  function innermost(nodes) {
    return nodes.filter((node, index) => {
      const next = nodes[index + 1];
      return next === void 0 || !contains(node, next);
    });
  }
  function editsOf({ start, end, kept }) {
    return [
      { start, end: kept.start, text: "" },
      { start: kept.end, end, text: "" }
    ];
  }
  function changesOnlyLinks(linked, links, plain) {
    const { before, after } = readingsOf(linked, links, plain);
    return JSON.stringify(before) === JSON.stringify(after);
  }
  function readingsOf(linked, links, plain) {
    const edits = links.flatMap(
      (link) => link.keeps === "nothing" ? [{ start: link.start, end: link.end, text: "," }] : editsOf(link)
    );
    const typed = links.some(({ keeps }) => keeps === "nothing") ? edited(linked, edits) : plain;
    const moved = moverOver(edits);
    const isLink = finderOfHolders(links.map(({ start, end }) => ({ start, end })));
    const isInEdit = finderOfHolders(edits);
    const withoutWords2 = links.filter(({ keeps }) => keeps !== "words");
    const isAddress = finderOfHolders(withoutWords2);
    const isAddressAfter = finderOfHolders(
      withoutWords2.map(({ start, end }) => ({ start: moved(start), end: moved(end) }))
    );
    const before = nodesOf(linked).filter(
      (node) => (node.name === "Paragraph" || !isInEdit(node)) && !(isInline(node) && isAddress(node))
    ).filter((node) => !/^(?:Link|Image)$/.test(node.name) || !isLink(node, true)).map(({ name: name2, start, end }) => ({ name: name2, start: moved(start), end: moved(end) }));
    const after = nodesOf(typed).filter((node) => !isInline(node) || !isAddressAfter(node));
    return {
      before: before.flatMap((node) => withoutBlankEnds(typed, node)),
      after: after.flatMap((node) => withoutBlankEnds(typed, node)),
      typed,
      moved
    };
  }
  function withoutBlankEnds(text, node) {
    if (isInline(node)) {
      return [node];
    }
    let { start } = node;
    while (start < node.end && " 	\r\n".includes(text.charAt(start))) {
      start += 1;
    }
    const end = endOfWordsAbove(text, node.end);
    return start < end ? [{ name: node.name, start, end }] : [];
  }
  function isInline({ name: name2 }) {
    return inline.test(name2);
  }
  function nodesOf(text) {
    const nodes = [];
    contentTree(text).tree.iterate({
      enter: ({ name: name2, from, to }) => {
        if (name2 !== "Document") {
          nodes.push({ name: name2, start: from, end: to });
        }
      }
    });
    return nodes;
  }
  function finderOfHolders(ranges) {
    const ends = ranges.map(({ end }) => end);
    return (range, isSame3 = false) => {
      const holder = ranges[firstFrom(ends, range.end)];
      return holder !== void 0 && contains(holder, range) && (!isSame3 || holder.start === range.start && holder.end === range.end);
    };
  }

  // src/quotes.ts
  var beforeWords = /^(?:[ \t>]|(?:[-*+]|\d{1,9}[.)])(?=[ \t]))*/;
  var spacesBefore2 = /^[ \t]*/;
  var blank3 = /^[ \t\r]*$/;
  var widestGap3 = 4;
  var containers2 = /* @__PURE__ */ new Set(["Document", "BulletList", "OrderedList", "ListItem", "Blockquote"]);
  var mostPasses2 = 10;
  var markers3 = /* @__PURE__ */ new Set(["ListMark", "QuoteMark"]);
  var listNodes = /* @__PURE__ */ new Set(["BulletList", "OrderedList", "ListItem"]);
  function toggleQuote(selection) {
    const { start, end } = selection;
    const spaced = spacedText(selection.text);
    const { text, blocks } = spaced;
    const endsAfterLine = end > start && selection.text[end - 1] === "\n";
    const selected = wholeLines(text, {
      start: spacedPosition(selection.text, spaced, start),
      end: spacedPosition(selection.text, spaced, endsAfterLine ? end - 1 : end)
    });
    const leaves = blocks.leaves.filter((leaf) => touches(leaf, selected));
    const innermostAround = (lines) => blocks.quotes.filter(
      (quote2) => leaves.length === 0 ? quote2.start <= endOfLine(text, lines.start) && startOfLine(text, lines.end) <= quote2.end : leaves.every((leaf) => contains(quote2, leaf))
    ).at(-1);
    const quote = innermostAround(withoutBlankEnds2(text, selected));
    if (quote !== void 0) {
      return unquotedText(selection, spaced, selected, quote);
    }
    const quoted = quotedText(selection, spaced, selected, start === end && leaves.length === 0);
    if (quoted.text !== selection.text) {
      return quoted;
    }
    const items = blocks.items.filter((item) => touches(item, selected));
    const quoteOfItems = blocks.quotes.filter((one) => items.every((item) => contains(one, item))).at(-1);
    return leaves.length > 0 || quoteOfItems === void 0 ? quoted : unquotedText(selection, spaced, selected, quoteOfItems);
  }
  function quotedText(selection, spaced, selected, isCaret) {
    const { text, blocks } = spaced;
    const range = wholeBlocks2(text, blocks, selected);
    const extended = isCaret ? { ...spaced, blocks: withLineInItem(text, blocks, range) } : spaced;
    const change = quotedLine(text, extended.blocks, range, isCaret);
    return changedText(selection, extended, selected, range, change);
  }
  function unquotedText(selection, spaced, selected, quote) {
    const { text, blocks } = spaced;
    const range = wholeBlocks2(text, blocks, selected, quote);
    const first = quote.blocks.find((block) => touches(block, range));
    const unquoted = (outdented2) => changedText(selection, spaced, selected, range, unquotedLine(text, blocks, quote, outdented2));
    if (first === void 0 || first.name === "CodeBlock") {
      return unquoted();
    }
    const outdented = { start: Math.max(first.start, range.start), end: first.end };
    if (isRightAfterMarker(text, quote, first)) {
      return unquoted(outdented);
    }
    const result = unquoted();
    const after = spacedText(result.text);
    const isInItemAbove = itemsFromAbove(after.text, after.blocks, range.start) > itemsFromAbove(text, blocks, range.start);
    return isInItemAbove ? unquoted(outdented) : result;
  }
  function isRightAfterMarker(text, { holder }, block) {
    return holder !== void 0 && startOfLine(text, holder.start) === startOfLine(text, block.start);
  }
  function itemsFromAbove(text, { items }, lineStart) {
    const words = lineStart + text.slice(lineStart).search(/[^ \t\r\n>]/);
    return items.filter(({ start, end }) => start < lineStart && words <= end).length;
  }
  function spacedText(original) {
    const originalLines = original.split("\n");
    const plainLines = originalLines.map((line) => spacedLine(line));
    const plain = textOf(plainLines);
    const blocks = blocksOf4(plain);
    if (plain === original) {
      return { text: plain, blocks, lines: plainLines };
    }
    const columns = codeColumns(plain, blocks);
    const lines = originalLines.map((line, index) => spacedLine(line, columns.get(index)));
    const text = textOf(lines);
    return { text, blocks: text === plain ? blocks : blocksOf4(text), lines };
  }
  function textOf(lines) {
    return lines.map(({ written: written2 }) => written2).join("\n");
  }
  function spacedLine(line, column = Infinity) {
    const wordsStart = beforeWords.exec(line)?.[0].length ?? 0;
    let head = "";
    let oldHead = 0;
    while (oldHead < wordsStart && head.length < column) {
      const character = line.charAt(oldHead);
      head += character === "	" ? " ".repeat(widthOf(character, head.length)) : character;
      oldHead += 1;
    }
    return { written: head + line.slice(oldHead), head: head.length, oldHead };
  }
  function codeColumns(text, blocks) {
    const lineNumbers = new Map(linesOf(text).map(({ start }, index) => [start, index]));
    const columns = /* @__PURE__ */ new Map();
    for (const code of blocks.codeBlocks) {
      const depth = blocks.quotes.filter((quote) => contains(quote, code)).length;
      const [firstLine, ...moreLines] = linesIn(text, code);
      if (firstLine === void 0) {
        continue;
      }
      const outerEnd = (line) => afterMark(text, line.start, marksIn(blocks, line)[depth - 1]);
      const indent = code.start - outerEnd(firstLine);
      columns.set(lineNumbers.get(firstLine.start) ?? 0, code.start - firstLine.start);
      for (const line of moreLines) {
        const start = outerEnd(line);
        const spaces = spacesIn2(text.slice(start, line.end)).length;
        columns.set(lineNumbers.get(line.start) ?? 0, start - line.start + Math.min(indent, spaces));
      }
    }
    return columns;
  }
  function spacedPosition(original, spaced, position) {
    const above = original.slice(0, position).split("\n");
    const words = above.at(-1) ?? "";
    const line = linesOf(spaced.text)[above.length - 1];
    return (line?.start ?? 0) + spacedColumn(words, spaced.lines[above.length - 1]);
  }
  function spacedColumn(part, line) {
    if (line === void 0 || part.length < line.oldHead) {
      return widthOf(part);
    }
    return part.length - line.oldHead + line.head;
  }
  function isPartOfContainer(name2) {
    return containers2.has(name2) || markers3.has(name2);
  }
  function blocksIn(node) {
    const blocks = [];
    for (let child = node.firstChild; child !== null; child = child.nextSibling) {
      if (!markers3.has(child.name)) {
        blocks.push({ name: child.name, start: child.from, end: child.to });
      }
    }
    return blocks;
  }
  function endOfWords2(node) {
    let last = node.lastChild;
    while (last?.name === "QuoteMark") {
      last = last.prevSibling;
    }
    return last !== null && listNodes.has(last.name) ? endOfWords2(last) : last?.to ?? node.to;
  }
  function blocksOf4(text) {
    const quotes = [];
    const openItems = [];
    const items = [];
    const numberedLists = [];
    const leaves = [];
    const paragraphs = [];
    const quoteMarks = /* @__PURE__ */ new Map();
    const codeBlocks = [];
    const addresses = [];
    contentTree(text).tree.iterate({
      enter: ({ name: name2, from, to, node }) => {
        const range = { start: from, end: listNodes.has(name2) ? endOfWords2(node) : to };
        if (name2 === "Blockquote") {
          quotes.push({ ...range, holder: openItems.at(-1), blocks: blocksIn(node) });
        } else if (name2 === "ListItem") {
          const item = { ...range, markerEnd: node.getChild("ListMark")?.to ?? from };
          items.push(item);
          openItems.push(item);
        } else if (name2 === "OrderedList") {
          numberedLists.push(range);
        } else if (name2 === "QuoteMark") {
          const lineStart = startOfLine(text, from);
          quoteMarks.set(lineStart, [...quoteMarks.get(lineStart) ?? [], from]);
        } else if (!isPartOfContainer(name2) && containers2.has(node.parent?.name ?? "")) {
          leaves.push(range);
          if (name2 === "FencedCode" || name2 === "CodeBlock") {
            codeBlocks.push(range);
          } else if (name2 === "LinkReference") {
            addresses.push(range);
          }
          if (name2 === "Paragraph" || name2.startsWith("SetextHeading")) {
            paragraphs.push(range);
          }
        }
      },
      leave: ({ name: name2 }) => {
        if (name2 === "ListItem") {
          openItems.pop();
        }
      }
    });
    return { quotes, items, numberedLists, leaves, codeBlocks, addresses, paragraphs, quoteMarks };
  }
  function wholeBlocks2(text, blocks, selected, quote) {
    const isInside = (block) => quote === void 0 || contains(quote, block);
    const leaves = blocks.leaves.filter(isInside);
    const items = blocks.items.filter(isInside);
    const numberedLists = blocks.numberedLists.filter(isInside);
    const touchedBy = (lines) => {
      const wholeItems = items.filter(
        (item) => quote === void 0 ? touches(item, lines) && !isAround(text, item, lines) : touches(item, lines)
      );
      return [
        ...leaves.filter((leaf) => touches(leaf, lines)),
        ...wholeItems,
        ...numberedLists.filter((list) => wholeItems.some((item) => contains(list, item)))
      ];
    };
    let range = selected;
    let touched = touchedBy(range);
    while (touched.length > 0) {
      const wider = wholeLines(text, {
        start: touched.reduce((least, { start }) => Math.min(least, start), Infinity),
        end: touched.reduce((most, { end }) => Math.max(most, end), 0)
      });
      if (wider.start === range.start && wider.end === range.end) {
        break;
      }
      range = wider;
      touched = touchedBy(range);
    }
    return range;
  }
  function quotedLine(text, blocks, range, isCaret) {
    const isEmptyLine = isCaret && blank3.test(text.slice(range.start, range.end));
    const holder = blocks.items.filter((item) => isAround(text, item, range)).at(-1);
    const column = holder === void 0 ? 0 : wordsColumn(text, blocks, holder);
    const siblings = blocks.quotes.filter(
      (quote) => touches(quote, range) && quote.holder === holder
    );
    const quotedLines = new Set(
      siblings.flatMap((quote) => linesIn(text, quote)).map(({ start }) => start)
    );
    const pad = " ".repeat(column);
    const change = (line) => {
      const words = text.slice(line.start, line.end);
      if (quotedLines.has(line.start)) {
        return void 0;
      }
      const indent = spacesIn2(words);
      const rest = words.slice(indent.length);
      const spaces = indent.slice(column);
      const isBlank = blank3.test(rest) && spaces === "" && !isCaret;
      const head = `${pad}>${isBlank ? "" : " "}${spaces}`;
      const read2 = isEmptyLine ? `${head}words` : head + rest;
      return { written: head + rest, read: read2, head: head.length, oldHead: indent.length };
    };
    return {
      change,
      separator: (_, areBothChanged) => areBothChanged ? `${pad}>` : "",
      separatesQuotes: true
    };
  }
  function unquotedLine(text, blocks, quote, outdented) {
    const depth = blocks.quotes.filter((one) => contains(one, quote)).length;
    const { holder } = quote;
    const outer = blocks.quotes.filter((one) => one !== quote && contains(one, quote)).at(-1);
    const isInOuter = holder !== void 0 && (outer === void 0 || contains(outer, holder));
    const column = isInOuter ? wordsColumn(text, blocks, holder) : 0;
    const spacesAfter = (mark, line) => spacesIn2(text.slice(mark + 1, line.end)).slice(1);
    const extraSpaces = /* @__PURE__ */ new Map();
    const outdent = (block) => {
      const lines = linesIn(text, block);
      const [firstLine] = lines;
      const mark = firstLine === void 0 ? void 0 : marksIn(blocks, firstLine)[depth - 1];
      if (firstLine !== void 0 && mark !== void 0) {
        const spaces = spacesAfter(mark, firstLine).length;
        lines.forEach(({ start }) => extraSpaces.set(start, spaces));
      }
    };
    if (outdented !== void 0) {
      outdent(outdented);
      const isInside = (item) => contains(quote, item) && touches(item, outdented);
      outermost(blocks.items.filter(isInside)).forEach(outdent);
    }
    const change = (line) => {
      const words = text.slice(line.start, line.end);
      const marks = marksIn(blocks, line);
      const mark = marks[depth - 1];
      if (mark === void 0) {
        return void 0;
      }
      const outerMark = marks[depth - 2];
      const outerEnd = afterMark(text, line.start, outerMark);
      const between = text.slice(outerEnd, mark);
      const after = text.slice(mark + 1, line.end);
      const indent = spacesIn2(after);
      const rest = after.slice(indent.length);
      const spaces = spacesAfter(mark, line).slice(extraSpaces.get(line.start) ?? 0);
      const isEmpty = blank3.test(rest);
      const lacksSpace = outerMark !== void 0 && text[outerMark + 1] !== " " && !isEmpty;
      const before = text.slice(line.start, outerEnd) + (lacksSpace ? " " : "") + (between.trim() === "" ? " ".repeat(column) : between);
      const kept = isEmpty && (indent === "" || before.trim() === "") ? before.trimEnd() : before;
      const head = kept + spaces;
      return { written: head + rest, head: head.length, oldHead: words.length - rest.length };
    };
    const separator = (line) => text.slice(line.start, afterMark(text, line.start, marksIn(blocks, line)[depth - 2])).replaceAll(/[^>]/g, " ").trimEnd();
    return { change, separator, separatesQuotes: false };
  }
  function outermost(blocks) {
    let end = -1;
    return blocks.filter((block) => {
      const isOutermost2 = block.start > end;
      end = Math.max(end, block.end);
      return isOutermost2;
    });
  }
  function wordsColumn(text, blocks, item) {
    const lineStart = startOfLine(text, item.start);
    const depth = blocks.quotes.filter((quote) => contains(quote, item)).length;
    const line = { start: lineStart, end: endOfLine(text, item.start) };
    const outerEnd = afterMark(text, lineStart, marksIn(blocks, line)[depth - 1]);
    const markerColumn = item.markerEnd - lineStart;
    const words = text.slice(item.markerEnd, line.end);
    const gap = spacesIn2(words).length;
    const isOneSpace = blank3.test(words) || gap > widestGap3;
    return markerColumn + (isOneSpace ? 1 : gap) - (outerEnd - lineStart);
  }
  function afterMark(text, lineStart, mark) {
    if (mark === void 0) {
      return lineStart;
    }
    return text[mark + 1] === " " ? mark + 2 : mark + 1;
  }
  var unmoved = { head: 0, oldHead: 0 };
  function changedText(selection, spaced, selected, range, lineChange) {
    const originalLines = linesOf(selection.text);
    const lines = linesOf(spaced.text).map((line, index) => {
      const isChanged = range.start <= line.start && line.end <= range.end;
      const change = isChanged ? lineChange.change(line) : void 0;
      if (change !== void 0) {
        return { line, isChanged, read: change.written, ...change };
      }
      const original = originalLines[index] ?? line;
      return {
        line,
        isChanged,
        read: spaced.text.slice(line.start, line.end),
        written: selection.text.slice(original.start, original.end),
        ...unmoved
      };
    });
    const asWritten2 = lines.map((line) => line.head > 0 ? { ...line, read: line.written } : line);
    const typedApart = linesToSeparate(spaced, lines, lineChange);
    const apart = lines.some(({ read: read2 }, index) => read2 !== asWritten2[index]?.read) ? linesToSeparate(spaced, asWritten2, lineChange, typedApart) : typedApart;
    const { text: result, starts } = joinedText(lines, apart, lineChange, "written");
    let { start, end } = selection;
    lines.forEach((changed2, index) => {
      const { line, written: written2 } = changed2;
      const original = originalLines[index] ?? line;
      const newStart = starts[index] ?? 0;
      if (selection.start !== selection.end) {
        start = line.start === selected.start ? newStart : start;
        end = line.end === selected.end ? newStart + written2.length : end;
      } else if (original.start <= selection.start && selection.start <= original.end) {
        const part = selection.text.slice(original.start, selection.start);
        const isMoved = changed2.head !== 0 || changed2.oldHead !== 0;
        const position = isMoved ? spacedColumn(part, spaced.lines[index]) : part.length;
        start = newStart + caretIn(changed2, position);
        end = start;
      }
    });
    return { text: result, start, end };
  }
  function linesToSeparate({ blocks }, lines, lineChange, alreadyApart = /* @__PURE__ */ new Set()) {
    const oldStarts = lines.map(({ line }) => line.start);
    const blocksBefore = blocksAcross(oldStarts, blocks.leaves);
    const heldBefore = heldAcross(oldStarts, blocks);
    const quotedTogether = blocksAcross(oldStarts, blocks.quotes);
    const apart = new Set(alreadyApart);
    for (let pass = 1; ; pass += 1) {
      const result = joinedText(lines, apart, lineChange, "read");
      const newBlocks = blocksOf4(result.text);
      const blocksAfter = blocksAcross(result.starts, newBlocks.paragraphs);
      const heldAfter = heldAcross(result.starts, newBlocks);
      const isMore = (after, before, index) => (after[index] ?? 0) > (before[index] ?? 0);
      const notApart = [...lines.keys()].filter((index) => !apart.has(index));
      const takenIn = notApart.filter(
        (index) => lineChange.separatesQuotes && quotedTogether[index] === 0 && lines[index]?.isChanged !== lines[index - 1]?.isChanged && (heldAfter.some((after, kind) => isMore(after, heldBefore[kind] ?? [], index)) || lines[index - 1]?.isChanged === true && goesOnFromAddress(result.text, newBlocks, result.starts[index] ?? 0))
      );
      const joinsItemOfAddress = (index) => {
        const above = lines[index - 1];
        return !lineChange.separatesQuotes && lines[index]?.isChanged === true && above?.isChanged === false && blocks.items.some((item) => touches(item, above.line)) && goesOnFromAddress(result.text, newBlocks, result.starts[index] ?? 0);
      };
      const joined2 = notApart.filter(
        (index) => isMore(blocksAfter, blocksBefore, index) || joinsItemOfAddress(index)
      );
      if (takenIn.length === 0 && joined2.length === 0) {
        return apart;
      }
      const firstJoined = pass > mostPasses2 ? joined2 : firstInEach(newBlocks.paragraphs, joined2, result.starts);
      const added = takenIn.length > 0 ? takenIn : firstJoined;
      added.forEach((index) => apart.add(index));
    }
  }
  function goesOnFromAddress(text, blocks, lineStart) {
    const line = wholeLines(text, { start: lineStart, end: lineStart });
    const above = wholeLines(text, { start: lineStart - 1, end: lineStart - 1 });
    return blocks.addresses.some((address) => touches(address, above)) && blocks.paragraphs.some((paragraph) => touches(paragraph, line)) && ![...blocks.items, ...blocks.quotes].some(({ start }) => contains(line, { start, end: start }));
  }
  function firstInEach(paragraphs, lineNumbers, lineStarts) {
    let next = 0;
    let last;
    return lineNumbers.filter((lineNumber) => {
      const lineStart = lineStarts[lineNumber] ?? 0;
      while ((paragraphs[next]?.end ?? Infinity) < lineStart) {
        next += 1;
      }
      const paragraph = paragraphs[next];
      const holder = paragraph !== void 0 && paragraph.start < lineStart ? paragraph : void 0;
      const isFirst = holder === void 0 || holder !== last;
      last = holder;
      return isFirst;
    });
  }
  function joinedText(lines, apart, { separator }, version) {
    const starts = [];
    let text = "";
    lines.forEach((changed2, index) => {
      const { line, isChanged } = changed2;
      const above = lines[index - 1];
      if (above !== void 0) {
        text += "\n";
      }
      if (above !== void 0 && apart.has(index)) {
        const lineBreak = above.written.endsWith("\r") ? "\r\n" : "\n";
        text += separator(isChanged ? line : above.line, isChanged && above.isChanged) + lineBreak;
      }
      starts.push(text.length);
      text += changed2[version];
    });
    return { text, starts };
  }
  function blocksAcross(lineStarts, blocks) {
    let next = 0;
    let open = [];
    return lineStarts.map((lineStart) => {
      const started = [];
      for (let block = blocks[next]; block !== void 0 && block.start < lineStart; ) {
        started.push(block);
        next += 1;
        block = blocks[next];
      }
      open = [...open, ...started].filter(({ end }) => end >= lineStart);
      return open.length;
    });
  }
  function heldAcross(lineStarts, { numberedLists, items, leaves }) {
    return [numberedLists, items, leaves].map((blocks) => blocksAcross(lineStarts, blocks));
  }
  function caretIn({ head, oldHead }, position) {
    if (position >= oldHead) {
      return position - oldHead + head;
    }
    return head > oldHead ? head : Math.min(position, head);
  }
  function linesIn(text, block) {
    const lines = wholeLines(text, block);
    return linesOf(text.slice(lines.start, lines.end)).map(({ start, end }) => ({
      start: lines.start + start,
      end: lines.start + end
    }));
  }
  function linesOf(text) {
    let start = 0;
    return text.split("\n").map((words) => {
      const line = { start, end: start + words.length };
      start = line.end + 1;
      return line;
    });
  }
  function marksIn({ quoteMarks }, line) {
    return quoteMarks.get(line.start) ?? [];
  }
  function spacesIn2(line) {
    return spacesBefore2.exec(line)?.[0] ?? "";
  }
  function wholeLines(text, { start, end }) {
    return { start: startOfLine(text, start), end: endOfLine(text, end) };
  }
  function withLineInItem(text, blocks, line) {
    const words = text.slice(line.start, line.end);
    const indent = spacesIn2(words).length;
    const wordsEnd = endOfWordsAbove(text, line.start);
    const isRightBelow = text.slice(wordsEnd, line.start).split("\n").length === 2;
    const reaches = (item) => wordsEnd <= item.end && item.end < line.start && (isRightBelow || item.end > item.markerEnd) && !blocks.quotes.some((quote) => contains(quote, item)) && wordsColumn(text, blocks, item) <= indent;
    const holder = blank3.test(words) ? blocks.items.filter(reaches).at(-1) : void 0;
    if (holder === void 0) {
      return blocks;
    }
    const extended = (block) => contains(block, holder) ? { ...block, end: Math.max(block.end, line.end) } : block;
    return {
      ...blocks,
      items: blocks.items.map(extended),
      numberedLists: blocks.numberedLists.map(extended)
    };
  }
  function withoutBlankEnds2(text, lines) {
    const end = Math.max(endOfWordsAbove(text, lines.end), lines.start);
    const blankStart = /^[ \t\r\n]*/.exec(text.slice(lines.start, end))?.[0].length ?? 0;
    return end === lines.start ? lines : wholeLines(text, { start: lines.start + blankStart, end });
  }
  function isAround(text, block, lines) {
    return block.start < lines.start && lines.end <= endOfLine(text, block.end);
  }

  // src/press.ts
  var buttons = [
    "bold",
    "italic",
    "heading",
    "heading1",
    "heading2",
    "heading3",
    "heading4",
    "heading5",
    "heading6",
    "bulletedList",
    "numberedList",
    "blockquote",
    "inlineCode",
    "divider",
    "link",
    "image",
    "strikethrough",
    "taskList",
    "codeBlock"
  ];
  var actions = {
    bold: (selection) => wrap(selection, "**"),
    italic: (selection) => wrap(selection, "*"),
    heading: headingOf(2),
    heading1: headingOf(1),
    heading2: headingOf(2),
    heading3: headingOf(3),
    heading4: headingOf(4),
    heading5: headingOf(5),
    heading6: headingOf(6),
    bulletedList: (selection) => prefixLines(selection, () => "- "),
    numberedList: (selection) => prefixLines(selection, (position) => `${position}. `),
    blockquote: toggleQuote,
    inlineCode: toggleInlineCode,
    divider: toggleDivider,
    link: toggleLink,
    image: toggleImage,
    strikethrough: (selection) => wrap(selection, "~~"),
    taskList: (selection) => prefixLines(selection, (_, markers4) => taskMarkerOf(markers4)),
    codeBlock: toggleCodeBlock
  };
  function press(button, { text, start, end }) {
    const action = actions[button];
    if (action === void 0) {
      throw new RangeError(`Unknown toolbar button: ${String(button)}`);
    }
    const from = clamp2(Math.min(start, end), text.length);
    const to = clamp2(Math.max(start, end), text.length);
    noticeTildesAround(text, from, to);
    try {
      return action({ text, start: from, end: to });
    } finally {
      forgetMarks();
    }
  }
  function headingOf(level) {
    const marker = `${"#".repeat(level)} `;
    return (selection) => prefixLines(selection, () => marker);
  }
  function clamp2(position, length) {
    return Math.min(Math.max(position, 0), length);
  }

  // src/emphasisReading.ts
  var hiddenNodes = /* @__PURE__ */ new Set([
    "URL",
    "FencedCode",
    "CodeBlock",
    "LinkLabel",
    "HTMLBlock",
    "ListMark",
    "TaskMarker"
  ]);
  var letterOrDigit = /[\p{L}\p{N}]/u;
  var stylesByName = {
    StrongEmphasis: "bold",
    Emphasis: "italic",
    Strikethrough: "strikethrough"
  };
  function read(text) {
    const hidden = /* @__PURE__ */ new Set();
    const phrases2 = [];
    const hide = ({ from, to }) => {
      for (let position = from; position < to; position += 1) {
        hidden.add(position);
      }
    };
    const { tree, addresses } = contentTreeAsShown(text);
    addresses.forEach(hide);
    tree.iterate({
      enter: (node) => {
        const style = stylesByName[node.name];
        if (style !== void 0) {
          phrases2.push({ style, from: node.from, to: node.to });
        } else if (hiddenNodes.has(node.name)) {
          hide(node);
        }
      }
    });
    return { hidden, phrases: phrases2 };
  }
  function isShownLetter(text, position, { hidden }) {
    return letterOrDigit.test(text.charAt(position)) && !hidden.has(position);
  }
  function readEmphasis(text) {
    const reading = read(text);
    const emphasised = reading.phrases.filter(({ style }) => style !== "strikethrough");
    return emphasised.map(({ style, from, to }) => {
      let letters = "";
      for (let position = from; position < to; position += 1) {
        letters += isShownLetter(text, position, reading) ? text.charAt(position) : "";
      }
      return { bold: style === "bold", letters };
    });
  }
  return __toCommonJS(index_exports);
})();
/*
Licences

markdown-toolbar-actions

MIT License

Copyright (c) 2026 Lo Zeno

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---

Third-party licence: @lezer/common

MIT License

Copyright (C) 2018 by Marijn Haverbeke <marijn@haverbeke.berlin> and others

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

---

Third-party licence: @lezer/highlight

MIT License

Copyright (C) 2018 by Marijn Haverbeke <marijn@haverbeke.berlin> and others

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.

---

Third-party licence: @lezer/markdown

MIT License

Copyright (C) 2020 by Marijn Haverbeke <marijn@haverbeke.berlin> and others

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
